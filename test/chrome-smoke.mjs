// Run with CTTL_CHROME and an empty CTTL_TEST_ROOT on the tank01 scratch volume.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { once } from "node:events";
import { unlinkSync, writeFileSync } from "node:fs";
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
const server = createServer((request, response) => {
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  if (request.url === "/other-tab") {
    response.end('<!doctype html><title>Different document</title><body style="background:#f00"></body>');
    return;
  }
  response.end(`<!doctype html><title>Synthetic webinar</title>
    <button onclick="const a=new AudioContext();const o=a.createOscillator();const g=a.createGain();
    g.gain.value=0.04;o.connect(g).connect(a.destination);o.start();window.signal=a">Play test signal</button>
    <canvas width="640" height="360"></canvas>
    <script>
    const canvas = document.querySelector("canvas");
    const context = canvas.getContext("2d");
    function frame(t) {
      context.fillStyle = "#123467";
      context.fillRect(0, 0, 640, 360);
      context.fillStyle = "#fddb43";
      context.fillRect((t / 5) % 560, 120, 80, 80);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    </script>`);
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const sample = `http://127.0.0.1:${server.address().port}/`;

function browser(profilePath = profile) {
  const child = spawn(executable, [
    "--remote-debugging-pipe", "--enable-unsafe-extension-debugging", "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--disable-sync", "--disable-component-update",
    `--user-data-dir=${profilePath}`, "about:blank",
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

async function setup(instance, existingId, loadExtension = true) {
  await instance.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: downloads });
  const { id } = loadExtension ? await instance.send("Extensions.loadUnpacked", { path: resolve("dist") }) : { id: existingId };
  if (existingId) assert.equal(id, existingId, "Chrome must reuse the extension origin after restart");
  const url = sample + Math.random().toString(16).slice(2);
  const { targetId } = await instance.send("Target.createTarget", { url });
  const page = await attach(instance, targetId);
  const tabs = (await instance.send("Target.getTargets", { filter: [{ type: "tab" }] })).targetInfos;
  const matchingTab = tabs.find((target) => target.url === url);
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
    if (file) return resolve(downloads, file);
    const feedback = await evaluate(instance, sessionId, "document.querySelector('#feedback')?.textContent").catch(() => "");
    if (feedback && !feedback.startsWith("Preparing") && !feedback.startsWith("Download started")) throw new Error(feedback);
    return false;
  });
}

async function meetFixture(instance, id) {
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
  return { id, targetId, tabTargetId: tab.targetId, page };
}

async function syntheticMeet(instance, extensionId) {
  const { id, targetId, tabTargetId, page } = await meetFixture(instance, extensionId);
  let control = await popup(instance, id, targetId, tabTargetId);
  assert.equal(await evaluate(instance, control.sessionId, "document.querySelector('#captions').checked"), false);
  await evaluate(instance, control.sessionId, "document.querySelector('#captions').click()");
  await until("Meet caption choice was not persisted", () => evaluate(instance, control.sessionId,
    "chrome.storage.local.get('meetCaptions').then(value => value.meetCaptions === true)"));
  await instance.send("Target.closeTarget", { targetId: control.targetId });
  control = await popup(instance, id, targetId, tabTargetId);
  assert.equal(await evaluate(instance, control.sessionId, "document.querySelector('#captions').checked"), true);
  await evaluate(instance, control.sessionId, "document.querySelector('#record').click()");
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
  assert.equal(await evaluate(instance, control.sessionId, "document.querySelector('#captions').checked"), true);
  const file = await download(instance, control.sessionId, "document.querySelector('#recentDownload').click()");
  const yaml = execFileSync("unzip", ["-p", file, "meeting.yaml"], { encoding: "utf8" });
  assert.match(yaml, /source_speaker_label: "Sample speaker"/);
  assert.match(yaml, /text: "Initial caption"/);
  assert.match(yaml, /text: "Revised caption"/);
  assert.match(yaml, /coverage: unavailable/);
  assert.equal(new Set([...yaml.matchAll(/observation_id: "([^"]+)"/g)].map((match) => match[1])).size, 1);
  await instance.send("Target.closeTarget", { targetId: control.targetId }).catch(() => undefined);
  console.log("Synthetic Meet caption consent, revisions and coverage loss passed with audio continuing.");
}

function checkBundle(file, minimumSeconds, interrupted, video = false, checkFrames = false) {
  execFileSync("unzip", ["-t", file]);
  const name = video ? "video.mp4" : "audio.mp3";
  const media = execFileSync("unzip", ["-p", file, name], { maxBuffer: 24 * 1024 * 1024 });
  const sidecar = execFileSync("unzip", ["-p", file, "meeting.yaml"], { encoding: "utf8" });
  assert.match(sidecar, interrupted ? /state: interrupted/ : /state: saved/);
  assert.match(sidecar, /source: mixed_tab_audio/);
  assert.match(sidecar, /media_clock: exported_container_presentation_timestamps/);
  assert(sidecar.includes(`sha256: ${createHash("sha256").update(media).digest("hex")}`));
  const path = resolve(root, name);
  writeFileSync(path, media);
  let decoding;
  try {
    const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-of", "json", path], { encoding: "utf8" }));
    const tracks = probe.streams.map(({ codec_name }) => codec_name).sort();
    assert.deepEqual(tracks, video ? ["aac", "h264"] : ["mp3"]);
    const picture = probe.streams.find((track) => track.codec_type === "video");
    if (video) {
      assert.deepEqual([picture.width, picture.height], [1920, 1080]);
      assert.match(sidecar, /source: rendered_tab_video/);
      assert.match(sidecar, /first_pts_ms: [0-9-]+/);
      assert.match(sidecar, /width: 1920\s+height: 1080/);
      assert.match(sidecar, /requested_max_fps: (30|60)\n/);
      const { packets } = JSON.parse(execFileSync("ffprobe", [
        "-v", "error", "-select_streams", "v:0", "-show_packets", "-show_entries", "packet=dts", "-of", "json", path,
      ], { encoding: "utf8" }));
      assert(packets.length > 1);
      assert(packets.every((packet, i) => Number.isFinite(Number(packet.dts))
        && (i === 0 || Number(packet.dts) > Number(packets[i - 1].dts))));
    }
    if (checkFrames) {
      const { frames } = JSON.parse(execFileSync("ffprobe", [
        "-v", "error", "-select_streams", "v", "-show_frames", "-show_entries",
        "frame=width,height", "-of", "json", path,
      ], { encoding: "utf8" }));
      assert(frames.length > 30);
      assert(frames.every((frame) => frame.width === 1920 && frame.height === 1080));
    }
    const pacing = picture ? ["-fps_mode", "passthrough", "-enc_time_base:v", picture.time_base] : [];
    decoding = spawnSync("ffmpeg", ["-hide_banner", "-xerror", "-i", path, ...pacing, "-af", "volumedetect", "-f", "null", "-"], {
      stdio: ["ignore", "ignore", "pipe"], encoding: "utf8", maxBuffer: 4 * 1024 * 1024,
    });
  } finally {
    unlinkSync(path);
  }
  assert.equal(decoding.status, 0, decoding.stderr);
  const matches = [...decoding.stderr.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
  const last = matches.at(-1);
  assert(last && Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3]) >= minimumSeconds, decoding.stderr);
  const volume = decoding.stderr.match(/mean_volume: (-?\d+(?:\.\d+)?) dB/);
  assert(volume && Number(volume[1]) > -60, decoding.stderr);
}

function checkSyncAdjustment(before, after) {
  const extracted = [resolve(root, "sync-source.mp4"), resolve(root, "sync-adjusted.mp4")];
  try {
    writeFileSync(extracted[0], before);
    writeFileSync(extracted[1], execFileSync("unzip", ["-p", after, "video.mp4"], { maxBuffer: 16 * 1024 * 1024 }));
    for (const stream of ["a", "v"]) {
      const [original, adjusted] = extracted.map((path) => JSON.parse(execFileSync("ffprobe", [
        "-v", "error", "-select_streams", stream + ":0", "-show_packets", "-show_data_hash", "SHA256",
        "-show_entries", "packet=pts_time,data_hash", "-of", "json", path,
      ], { encoding: "utf8" })).packets);
      assert(original.length > 2);
      assert.deepEqual(adjusted.map((p) => p.data_hash), original.map((p) => p.data_hash));
      const shift = stream === "v" ? .075 : 0;
      assert(adjusted.every((p, i) => Math.abs(Number(p.pts_time) - Number(original[i].pts_time) - shift) < .002));
    }
    const yaml = execFileSync("unzip", ["-p", after, "meeting.yaml"], { encoding: "utf8" });
    assert.match(yaml, /picture_delay_ms: 75/);
    const sourceJournal = yaml.split("source_journal:")[1].split("coverage:")[0];
    let offset = 0;
    for (const [, length, hash] of sourceJournal.matchAll(/bytes: (\d+)\n\s+sha256: "([0-9a-f]+)"/g)) {
      const end = offset + Number(length);
      assert.equal(createHash("sha256").update(before.subarray(offset, end)).digest("hex"), hash);
      offset = end;
    }
    assert.equal(offset, before.length);
  } finally {
    for (const path of extracted) {
      try { unlinkSync(path); } catch (error) { if (error.code !== "ENOENT") throw error; }
    }
  }
}

async function videoCapture(instance, testTab) {
  let control = await popup(instance, testTab.id, testTab.targetId, testTab.tabTargetId);
  const worker = await until("CTTL worker did not start", async () => {
    const { targetInfos } = await instance.send("Target.getTargets");
    return targetInfos.find((target) => target.url === `chrome-extension://${testTab.id}/worker.js`);
  });
  const workerSession = await attach(instance, worker.targetId);
  await evaluate(instance, control.sessionId, "document.querySelector('#videoMode').click()");
  await evaluate(instance, control.sessionId, "document.querySelector('#record').click()").catch((error) => {
    if (!error.message.includes("Session with given id not found")) throw error;
  });
  try {
    await until("Tab video did not start", () => evaluate(instance, workerSession, "chrome.action.getBadgeText({}).then(text => text === 'REC')"));
  } catch (error) {
    const feedback = await evaluate(instance, control.sessionId, "document.querySelector('#feedback')?.textContent").catch(() => undefined);
    const status = await evaluate(instance, workerSession,
      'chrome.runtime.sendMessage({target: "recorder", kind:"status"}).catch(error => ({error:error.message}))');
    throw new Error(`${error.message}. Popup: ${feedback}. Recorder: ${JSON.stringify(status)}`);
  }
  let locked = await evaluate(instance, control.sessionId, "document.querySelector('#mode').disabled && document.querySelector('#mode').hidden").catch(() => null);
  if (locked === null) {
    control = await popup(instance, testTab.id, testTab.targetId, testTab.tabTargetId);
    locked = await evaluate(instance, control.sessionId, "document.querySelector('#mode').disabled && document.querySelector('#mode').hidden");
  }
  assert(locked);
  return control;
}

let running;
try {
  running = browser();
  const first = await setup(running);
  let control = await popup(running, first.id, first.targetId, first.tabTargetId);
  assert.equal(await evaluate(running, control.sessionId, "document.querySelector('#audioMode').checked"), true);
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

  control = await popup(running, again.id, again.targetId, again.tabTargetId);
  assert.equal(await evaluate(running, control.sessionId, "document.querySelector('#captionsOption').hidden"), true);
  await evaluate(running, control.sessionId, "document.querySelector('#videoMode').click()");
  await until("Video mode was not persisted", () => evaluate(running, control.sessionId,
    "chrome.storage.local.get('recordingMode').then(value => value.recordingMode === 'video')"));
  running.child.kill("SIGTERM");
  await running.exit;

  running = browser();
  const rememberedTab = await setup(running, again.id);
  control = await popup(running, rememberedTab.id, rememberedTab.targetId, rememberedTab.tabTargetId);
  assert(await evaluate(running, control.sessionId,
    "document.querySelector('#videoMode').checked && document.querySelector('#captionsOption').hidden && document.querySelector('#record').textContent === 'Start recording'"));
  await evaluate(running, control.sessionId, "document.querySelector('#audioMode').click()");
  await until("Audio mode was not persisted", () => evaluate(running, control.sessionId,
    "chrome.storage.local.get('recordingMode').then(value => value.recordingMode === 'audio')"));
  await running.send("Target.closeTarget", { targetId: control.targetId });
  const rememberedMeet = await meetFixture(running, again.id);
  control = await popup(running, rememberedMeet.id, rememberedMeet.targetId, rememberedMeet.tabTargetId);
  assert(await evaluate(running, control.sessionId,
    "document.querySelector('#audioMode').checked && !document.querySelector('#captionsOption').hidden && document.querySelector('#captions').checked"));
  await evaluate(running, control.sessionId, "document.querySelector('#captions').click()");
  await until("Turning Meet captions off was not persisted", () => evaluate(running, control.sessionId,
    "chrome.storage.local.get('meetCaptions').then(value => value.meetCaptions === false)"));
  await running.send("Target.closeTarget", { targetId: control.targetId });
  control = await popup(running, rememberedMeet.id, rememberedMeet.targetId, rememberedMeet.tabTargetId);
  assert.equal(await evaluate(running, control.sessionId, "document.querySelector('#captions').checked"), false);
  console.log("Recording mode and Meet captions survive popup closure and Chrome restart, and can be turned off again.");

  running.child.kill("SIGTERM");
  await running.exit;
  const videoProfile = resolve(root, "profile-video");
  running = browser(videoProfile);
  const videoTab = await setup(running);
  const { windowId } = await running.send("Browser.getWindowForTarget", { targetId: videoTab.targetId });
  await running.send("Browser.setWindowBounds", { windowId, bounds: { left: 20, top: 50, width: 700, height: 520 } });
  const smallWidth = await until("The starting viewport did not shrink", async () => {
    const width = await evaluate(running, videoTab.page, "innerWidth");
    return width < 800 && width;
  });
  control = await videoCapture(running, videoTab);
  await running.send("Target.closeTarget", { targetId: control.targetId }).catch(() => undefined);
  await delay(2_600);
  await running.send("Browser.setWindowBounds", { windowId, bounds: { left: 20, top: 50, width: 1120, height: 840 } });
  await until("The recording tab did not grow", async () => await evaluate(running, videoTab.page, "innerWidth") > smallWidth + 100);
  await delay(2_600);
  control = await popup(running, videoTab.id, videoTab.targetId, videoTab.tabTargetId);
  assert.match(await evaluate(running, control.sessionId, "document.querySelector('#status').textContent"), /^Recording/);
  await evaluate(running, control.sessionId, "document.querySelector('#record').click()");
  await until("Video recording did not save", () => evaluate(running, control.sessionId, "!document.querySelector('#recent').hidden"));
  const offscreenTarget = await until("The offscreen recorder wasn't available", async () => {
    const { targetInfos } = await running.send("Target.getTargets");
    return targetInfos.find((target) => target.url === `chrome-extension://${videoTab.id}/offscreen.html`);
  });
  const offscreen = await attach(running, offscreenTarget.targetId);
  const raw = await evaluate(running, offscreen, `(async () => {
    const journal = await import(chrome.runtime.getURL("journal.js"));
    const [saved] = await journal.sessions();
    const { chunks } = await journal.readBundle(saved.id);
    const bytes = new Uint8Array(await new Blob(chunks.map(chunk => chunk.audio)).arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(binary);
  })()`);
  const video = await download(running, control.sessionId, "document.querySelector('#recentDownload').click()");
  checkBundle(video, 4, false, true, true);
  checkSyncAdjustment(Buffer.from(raw, "base64"), video);
  console.log("Every decoded frame stayed 1920×1080 through resize. The exported picture was delayed 75 ms and both tracks’ encoded packets were identical.");
  await delay(600);
  await running.send("Target.closeTarget", { targetId: control.targetId }).catch(() => undefined);
  control = await videoCapture(running, videoTab);
  await delay(7_200);
  running.child.kill("SIGKILL");
  await running.exit;

  running = browser(videoProfile);
  const afterVideo = await setup(running, videoTab.id);
  control = await popup(running, afterVideo.id, afterVideo.targetId, afterVideo.tabTargetId);
  await evaluate(running, control.sessionId, "document.querySelector('#libraryView').click()");
  await until("Interrupted video was not recovered", () => evaluate(running, control.sessionId,
    "document.querySelector('#items li')?.textContent.includes('Video · Interrupted')"));
  const recoveredVideo = await download(running, control.sessionId, "document.querySelector('#items button').click()");
  checkBundle(recoveredVideo, 2, true, true);
  console.log("Video mode locked before capture and produced playable H.264/AAC MP4 after stop and crash.");

  await running.send("Target.closeTarget", { targetId: control.targetId }).catch(() => undefined);
  await delay(600);
  const other = (await running.send("Target.createTarget", { url: `${sample}other-tab`, background: true })).targetId;
  control = await videoCapture(running, afterVideo);
  await delay(2_200);
  await running.send("Target.activateTarget", { targetId: other });
  await delay(2_200);
  await running.send("Page.navigate", { url: `${sample}other-tab` }, afterVideo.page);
  await delay(500);
  control = await popup(running, afterVideo.id, afterVideo.targetId, afterVideo.tabTargetId);
  await evaluate(running, control.sessionId, "document.querySelector('#libraryView').click()");
  await until("Tab navigation did not stop recording", () => evaluate(running, control.sessionId,
    "document.querySelector('#items li')?.textContent.includes('The recorded tab navigated.')"));
  const navigated = await download(running, control.sessionId, "document.querySelector('#items button').click()");
  checkBundle(navigated, 2, true, true);
  const bytes = execFileSync("unzip", ["-p", navigated, "video.mp4"]);
  const pixels = execFileSync("ffmpeg", [
    "-v", "error", "-i", "pipe:0", "-an", "-vf", "crop=2:2:20:20,scale=1:1,format=rgb24", "-f", "rawvideo", "pipe:1",
  ], { input: bytes });
  assert(pixels.length >= 3);
  for (let pixel = 0; pixel < pixels.length; pixel += 3) {
    assert(pixels[pixel] < 160, "Video included the red page from another tab or after navigation");
  }
  console.log("Tab switch kept the selected source and navigation stopped capture without including the red page.");
} finally {
  server.close();
  if (running && running.child.exitCode === null && running.child.signalCode === null) {
    running.child.kill("SIGTERM");
    await running.exit;
  }
}
