// Run with CTTL_CHROME and an empty CTTL_TEST_ROOT on the tank01 scratch volume.
import assert from "node:assert/strict";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdir, readdir } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.env.CTTL_TEST_ROOT;
const executable = process.env.CTTL_CHROME;
assert(root && executable, "Set CTTL_TEST_ROOT and CTTL_CHROME.");
const profile = resolve(root, "profile");
const downloads = resolve(root, "downloads");
await mkdir(downloads, { recursive: true });
const delay = (ms) => new Promise((done) => setTimeout(done, ms));
const server = createServer((_request, response) => {
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  response.end(`<!doctype html><title>Synthetic webinar</title>
    <button onclick="const a=new AudioContext();const o=a.createOscillator();const g=a.createGain();
    g.gain.value=0.04;o.connect(g).connect(a.destination);o.start();window.signal=a">Play test signal</button>`);
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const sample = `http://127.0.0.1:${server.address().port}/`;

function browser() {
  const child = spawn(executable, [
    "--remote-debugging-pipe", "--enable-unsafe-extension-debugging", "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--disable-sync", "--disable-component-update",
    `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  const exit = once(child, "exit");
  const commands = new Map();
  const listeners = new Map();
  let sequence = 0;
  let read = "";
  child.stdio[4].setEncoding("utf8").on("data", (chunk) => {
    read += chunk;
    for (let end; (end = read.indexOf("\0")) !== -1;) {
      const message = JSON.parse(read.slice(0, end));
      read = read.slice(end + 1);
      const job = commands.get(message.id);
      if (!job) {
        listeners.get(message.method)?.(message.params, message.sessionId);
        continue;
      }
      commands.delete(message.id);
      clearTimeout(job.timeout);
      if (message.error) job.reject(new Error(`${job.method}: ${message.error.message} ${message.error.data ?? ""}`));
      else job.resolve(message.result);
    }
  });
  child.stdio[3].on("error", () => undefined);
  const send = (method, params = {}, sessionId) => new Promise((resolveCommand, reject) => {
    const id = ++sequence;
    const timeout = setTimeout(() => {
      commands.delete(id);
      reject(new Error(`${method} timed out`));
    }, 8_000);
    commands.set(id, { method, resolve: resolveCommand, reject, timeout });
    child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
  });
  return { send, child, exit, listeners };
}

async function until(label, check) {
  for (let retry = 0; retry < 60; retry++) {
    const value = await check();
    if (value) return value;
    await delay(150);
  }
  throw new Error(label);
}

async function attach(instance, targetId) {
  return (await instance.send("Target.attachToTarget", { targetId, flatten: true })).sessionId;
}

async function evaluate(instance, sessionId, expression) {
  const reply = await instance.send("Runtime.evaluate", {
    expression, awaitPromise: true, returnByValue: true, userGesture: true,
  }, sessionId);
  if (reply.exceptionDetails) throw new Error(reply.result.description ?? reply.exceptionDetails.text);
  return reply.result.value;
}

async function setup(instance, existingId) {
  await instance.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: downloads });
  const { id } = await instance.send("Extensions.loadUnpacked", { path: resolve("dist") });
  if (existingId) assert.equal(id, existingId, "Chrome must reuse the extension origin after restart");
  const { targetId } = await instance.send("Target.createTarget", { url: sample });
  const page = await attach(instance, targetId);
  const tabs = (await instance.send("Target.getTargets", { filter: [{ type: "tab" }] })).targetInfos;
  const matchingTab = tabs.find((target) => target.url === sample);
  assert(matchingTab, JSON.stringify(tabs));
  await until("Synthetic audio tab did not load", () => evaluate(instance, page, "!!document.querySelector('button')"));
  await evaluate(instance, page, "document.querySelector('button').click()");
  return { id, targetId, tabTargetId: matchingTab.targetId, page };
}

async function popup(instance, id, targetId, tabTargetId) {
  await instance.send("Target.activateTarget", { targetId });
  await instance.send("Extensions.triggerAction", { id, targetId: tabTargetId });
  const popupTarget = await until("The toolbar popup did not open", async () => {
    const { targetInfos } = await instance.send("Target.getTargets");
    return targetInfos.find((target) => target.url === `chrome-extension://${id}/popup.html`);
  });
  const sessionId = await attach(instance, popupTarget.targetId);
  await until("Popup did not get the recording state", async () => {
    const state = await evaluate(instance, sessionId, "document.querySelector('#status')?.textContent");
    return state && !state.startsWith("Loading") && state;
  });
  return { sessionId, targetId: popupTarget.targetId };
}

async function download(instance, sessionId, expression) {
  const earlier = await readdir(downloads);
  await evaluate(instance, sessionId, expression);
  return until("The ZIP did not download", async () => {
    const file = (await readdir(downloads)).find((name) => name.endsWith(".zip") && !earlier.includes(name));
    return file && resolve(downloads, file);
  });
}

async function syntheticMeet(instance, extensionId) {
  const url = "https://meet.google.com/abc-defg-hij";
  const html = `<!doctype html><title>Synthetic Meet fixture</title>
    <button onclick="const a=new AudioContext();const o=a.createOscillator();const g=a.createGain();
    g.gain.value=0.04;o.connect(g).connect(a.destination);o.start();window.signal=a">Play test signal</button>
    <div role="region" aria-label="Captions"><div class="nMcdL"><span class="NWpY1d">Sample speaker</span>
    <span class="ygicle">Initial caption</span></div></div>`;
  const { targetId } = await instance.send("Target.createTarget", { url: "about:blank" });
  const page = await attach(instance, targetId);
  instance.listeners.set("Fetch.requestPaused", (event, source) => {
    if (source !== page) return;
    const params = { requestId: event.requestId };
    const method = event.request.url === url ? "Fetch.fulfillRequest" : "Fetch.failRequest";
    Object.assign(params, event.request.url === url
      ? { responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "text/html; charset=utf-8" }],
          body: Buffer.from(html).toString("base64") }
      : { errorReason: "Aborted" });
    void instance.send(method, params, page).catch(() => undefined);
  });
  await instance.send("Fetch.enable", { patterns: [{ urlPattern: "*" }] }, page);
  await instance.send("Page.navigate", { url }, page);
  await until("Meet fixture did not load", () => evaluate(instance, page, "!!document.querySelector('.ygicle')"));
  await evaluate(instance, page, "document.querySelector('button').click()");
  const { targetInfos } = await instance.send("Target.getTargets", { filter: [{ type: "tab" }] });
  const tab = targetInfos.find((target) => target.url === url);
  assert(tab, "Synthetic Meet tab target was not exposed");
  const control = await popup(instance, extensionId, targetId, tab.targetId);
  await evaluate(instance, control.sessionId, "document.querySelector('#captions').click(); document.querySelector('#record').click()");
  await until("The synthetic Meet caption adapter did not observe the region", () => evaluate(instance, control.sessionId,
    "document.querySelector('#captionStatus').textContent === 'Meet captions detected'"));
  await evaluate(instance, page, "document.querySelector('.ygicle').textContent = 'Revised caption'");
  await delay(1_100);
  await evaluate(instance, page, "document.querySelector('[aria-label=Captions]').remove()");
  await until("Caption coverage loss was not shown", () => evaluate(instance, control.sessionId,
    "document.querySelector('#captionStatus').textContent === 'Meet captions unavailable'"));
  assert.match(await evaluate(instance, control.sessionId, "document.querySelector('#status').textContent"), /^Recording/);
  await evaluate(instance, control.sessionId, "document.querySelector('#record').click()");
  await until("The synthetic Meet recording did not save", () => evaluate(instance, control.sessionId, "!document.querySelector('#recent').hidden"));
  const file = await download(instance, control.sessionId, "document.querySelector('#recentDownload').click()");
  const yaml = execFileSync("unzip", ["-p", file, "meeting.yaml"], { encoding: "utf8" });
  assert.match(yaml, /source_speaker_label: "Sample speaker"/);
  assert.match(yaml, /text: "Initial caption"/);
  assert.match(yaml, /text: "Revised caption"/);
  assert.match(yaml, /coverage: unavailable/);
  assert.equal(new Set([...yaml.matchAll(/observation_id: "([^"]+)"/g)].map((match) => match[1])).size, 1);
  console.log("Synthetic Meet caption consent, revisions and coverage loss passed with audio continuing.");
}

function checkBundle(file, minimumSeconds, interrupted) {
  execFileSync("unzip", ["-t", file]);
  const audio = execFileSync("unzip", ["-p", file, "audio.webm"]);
  const sidecar = execFileSync("unzip", ["-p", file, "meeting.yaml"], { encoding: "utf8" });
  assert.match(sidecar, interrupted ? /state: interrupted/ : /state: saved/);
  assert.match(sidecar, /source: mixed_tab_audio/);
  const decoding = spawnSync("ffmpeg", ["-hide_banner", "-i", "pipe:0", "-af", "volumedetect", "-f", "null", "-"], {
    input: audio, stdio: ["pipe", "ignore", "pipe"], encoding: "utf8", maxBuffer: 4 * 1024 * 1024,
  });
  // Check decoded duration independently of the container's duration header.
  assert.equal(decoding.status, 0, decoding.stderr);
  const matches = [...decoding.stderr.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
  const last = matches.at(-1);
  assert(last && Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3]) >= minimumSeconds);
  const volume = decoding.stderr.match(/mean_volume: (-?\d+(?:\.\d+)?) dB/);
  assert(volume && Number(volume[1]) > -60, decoding.stderr);
  const timing = Number(sidecar.match(/approximate_committed_end_ms: (\d+)/)?.[1]);
  assert(timing >= minimumSeconds * 1000);
}

let running;
try {
  running = browser();
  const first = await setup(running);
  let control = await popup(running, first.id, first.targetId, first.tabTargetId);
  await evaluate(running, control.sessionId, "document.querySelector('#record').click()");
  await until("Tab recording did not start", () => evaluate(running, control.sessionId,
    "document.querySelector('#status').textContent.startsWith('Recording') || (document.querySelector('#feedback').textContent && (()=>{throw Error(document.querySelector('#feedback').textContent)})())"));
  await running.send("Target.closeTarget", { targetId: control.targetId });
  await delay(3_200);
  control = await popup(running, first.id, first.targetId, first.tabTargetId);
  assert.match(await evaluate(running, control.sessionId, "document.querySelector('#status').textContent"), /^Recording/);
  await evaluate(running, control.sessionId, "document.querySelector('#record').click()");
  await until("Meeting did not save", () => evaluate(running, control.sessionId, "!document.querySelector('#recent').hidden"));
  const saved = await download(running, control.sessionId, "document.querySelector('#recentDownload').click()");
  checkBundle(saved, 3, false);
  console.log("Normal start, popup close, stop and playable meeting download passed.");

  await evaluate(running, control.sessionId, "if (!document.querySelector('#recent').hidden) document.querySelector('#record').click(); document.querySelector('#record').click()");
  await until("Second tab recording did not start", () => evaluate(running, control.sessionId, "document.querySelector('#status').textContent.startsWith('Recording')"));
  await delay(3_200);
  running.child.kill("SIGKILL");
  await running.exit;

  running = browser();
  const again = await setup(running, first.id);
  control = await popup(running, again.id, again.targetId, again.tabTargetId);
  await evaluate(running, control.sessionId, "document.querySelector('#libraryView').click()");
  await until("Interrupted meeting was not recovered", () => evaluate(running, control.sessionId, "document.querySelector('#items').textContent.includes('Interrupted')"));
  const recovered = await download(running, control.sessionId, "document.querySelector('#items button').click()");
  checkBundle(recovered, 2, true);
  // Chrome can close the extension popup as the browser download UI takes focus.
  await running.send("Target.closeTarget", { targetId: control.targetId }).catch(() => undefined);
  control = await popup(running, again.id, again.targetId, again.tabTargetId);
  await evaluate(running, control.sessionId, "document.querySelector('#libraryView').click()");
  await until("The recovered recording could not be selected for deletion", () =>
    evaluate(running, control.sessionId, "!!document.querySelector('#items button[data-action=delete]:not(:disabled)')"));
  await evaluate(running, control.sessionId, "document.querySelector('#items button[data-action=delete]').click(); document.querySelector('dialog button.danger').click()");
  await until("Deleted session still appears", () => evaluate(running, control.sessionId, "document.querySelectorAll('#items li').length === 1"));
  console.log("Browser crash recovery, interrupted bundle and library deletion passed.");
  await syntheticMeet(running, again.id);
} finally {
  server.close();
  if (running && running.child.exitCode === null && running.child.signalCode === null) {
    running.child.kill("SIGTERM");
    await running.exit;
  }
}
