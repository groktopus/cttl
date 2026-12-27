import { deleteSession, finish, sessions } from "./journal.js";
import { isMeet, isRecordingMode, isVideoSyncMs, MAX_CAPTION_LENGTH, type CaptureStatus, type Coverage, type Evidence } from "./model.js";

const offscreenUrl = chrome.runtime.getURL("offscreen.html");
const popupUrl = chrome.runtime.getURL("popup.html");
const idle: CaptureStatus = { session: null, phase: "idle" };
let pending = Promise.resolve();
let creatingRecorder: Promise<void> | undefined;
let lastCaptionBatch = 0;
let overflowSession: string | undefined;

function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const value = pending.then(operation);
  pending = value.then(() => undefined, () => undefined);
  return value;
}

async function recorderExists(): Promise<boolean> {
  return (await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [offscreenUrl],
  })).length > 0;
}

async function initializeRecorder(): Promise<void> {
  creatingRecorder ??= (async () => {
    if (await recorderExists()) return;
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: [chrome.offscreen.Reason.USER_MEDIA, chrome.offscreen.Reason.BLOBS],
      justification: "Record the selected tab and prepare local meeting downloads even when the toolbar popup is closed.",
    });
  })().finally(() => { creatingRecorder = undefined; });
  return creatingRecorder;
}

async function recorder<T>(kind: string, data: Record<string, unknown> = {}): Promise<T> {
  const response = await chrome.runtime.sendMessage({ ...data, target: "recorder", kind });
  if (!response?.ok) throw new Error(response?.error ?? "The recording service is unavailable.");
  return response.value as T;
}

async function refresh(): Promise<CaptureStatus> {
  const current = await recorderExists() ? await recorder<CaptureStatus>("status") : idle;
  const rows = await sessions();
  for (const row of rows) {
    if (row.state === "recording" && row.id !== current.session?.id) {
      await finish(row.id, "Chrome closed or the recorder was interrupted. Only committed audio was recovered.", true);
    }
  }
  const on = current.phase === "recording";
  await chrome.action.setBadgeText({ text: on ? "REC" : "" });
  if (on) await chrome.action.setBadgeBackgroundColor({ color: "#a71930" });
  const recordingTitle = current.session?.mode === "video" ? "Recording tab audio and video" : "Recording tab audio";
  await chrome.action.setTitle({ title: on ? `CTTL — ${recordingTitle}` : "CTTL" });
  if (current.session) {
    current.session = rows.find((row) => row.id === current.session?.id) ?? current.session;
  }
  return current;
}

function idFrom(message: Record<string, unknown>): string {
  if (typeof message.id !== "string" || !/^[0-9a-f-]{36}$/.test(message.id)) throw new Error("Choose a saved recording.");
  return message.id;
}

async function action(message: Record<string, unknown>): Promise<unknown> {
  switch (message.kind) {
    case "state": {
      const status = await refresh();
      return { ...status, recordings: (await sessions()).filter((row) => row.state !== "recording") };
    }
    case "start": {
      const mode = message.mode;
      if (!isRecordingMode(mode)) throw new Error("Choose a recording mode before starting.");
      if ((await refresh()).phase !== "idle") throw new Error("Stop the current recording first.");
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (typeof tab?.id !== "number" || tab.id !== message.tabId) throw new Error("Open CTTL on the tab you want to record.");
      const captions = message.captions === true && isMeet(tab.url);
      await initializeRecorder();
      const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id });
      const title = (tab.title?.trim() || "Tab recording").slice(0, 200);
      const session = await recorder<CaptureStatus["session"]>("start", { streamId, tabId: tab.id, title, captions, mode });
      overflowSession = undefined;
      lastCaptionBatch = 0;
      if (captions && session) {
        try {
          await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["meet.js"] });
          await chrome.tabs.sendMessage(tab.id, { kind: "cttl-start-captions", sessionId: session.id }, { frameId: 0 });
        } catch {
          await recorder("evidence", {
            sessionId: session.id, event: { sessionId: session.id, kind: "coverage", coverage: "unavailable" },
          });
        }
      }
      await refresh();
      return;
    }
    case "stop": {
      const current = await refresh();
      if (current.session) {
        await stopCaptions(current.session.tabId);
        await recorder("stop");
      }
      await refresh();
      return;
    }
    case "download": {
      const id = idFrom(message);
      const pictureDelayMs = message.pictureDelayMs ?? 0;
      if (!isVideoSyncMs(pictureDelayMs)) throw new Error("Choose a video sync adjustment from −500 to 500 ms.");
      await initializeRecorder();
      const { url } = await recorder<{ url: string }>("package", { id, pictureDelayMs });
      try {
        const row = (await sessions()).find((item) => item.id === id);
        const title = (row?.title ?? "Meeting").replace(/[^\p{L}\p{N} -]+/gu, " ").trim().replace(/\s+/g, "-").slice(0, 65);
        const date = new Date(row?.startedAt ?? Date.now()).toISOString().replace(/[:.]/g, "-");
        const downloadId = await chrome.downloads.download({
          url, filename: `${title || "Meeting"}-${date}.zip`, conflictAction: "uniquify",
        });
        await recorder("bindDownload", { url, id: downloadId });
        const [download] = await chrome.downloads.search({ id: downloadId });
        if (download && download.state !== "in_progress") await recorder("releaseDownload", { id: downloadId });
        return;
      } catch (error) {
        await recorder("releaseDownload", { url }).catch(() => undefined);
        throw error;
      }
    }
    case "delete": return deleteSession(idFrom(message));
    default: throw new Error("Unknown CTTL action.");
  }
}

async function stopCaptions(tabId: number): Promise<void> {
  await chrome.tabs.sendMessage(tabId, { kind: "cttl-stop-captions" }, { frameId: 0 }).catch(() => undefined);
}

async function endTab(tabId: number, reason: string, navigation = false): Promise<void> {
  if (!(await recorderExists())) return;
  const current = await recorder<CaptureStatus>("status");
  if (current.session?.tabId === tabId && current.phase === "recording") {
    await Promise.all([
      recorder("stop", { reason, discardTail: navigation && current.session.mode === "video" }),
      stopCaptions(tabId),
    ]);
    await refresh();
  }
}

async function captions(message: Record<string, unknown>, sender: chrome.runtime.MessageSender): Promise<boolean> {
  if (!sender.tab || sender.frameId !== 0 || !isMeet(sender.url) || !await recorderExists()) return false;
  const current = await recorder<CaptureStatus>("status");
  const session = current.session;
  if (!session || session.tabId !== sender.tab.id || current.phase !== "recording"
    || session.id !== message.sessionId || session.captions === "disabled" || overflowSession === session.id) return false;
  if (message.kind === "captionLease") return true;
  const now = performance.now();
  if (!Array.isArray(message.events) || message.events.length > 8 || now - lastCaptionBatch < 200) return true;
  lastCaptionBatch = now;
  for (const value of message.events) {
    if (!value || typeof value !== "object") continue;
    let event: Omit<Evidence, "elapsedMs" | "sequence">;
    if (value.kind === "coverage" && ["waiting", "observed", "unavailable"].includes(value.coverage)) {
      event = { sessionId: session.id, kind: "coverage", coverage: value.coverage as Coverage };
    } else if (value.kind === "caption" && typeof value.text === "string" && value.text.trim()
      && value.text.length <= MAX_CAPTION_LENGTH && typeof value.observationId === "string"
      && /^[a-z0-9-]{1,64}$/.test(value.observationId)) {
      event = {
        sessionId: session.id, kind: "caption", text: value.text.trim(),
        speaker: typeof value.speaker === "string" ? value.speaker.trim().slice(0, 120) || undefined : undefined,
        observationId: value.observationId,
      };
    } else continue;
    if (!await recorder<boolean>("evidence", { sessionId: session.id, event })) {
      overflowSession = session.id;
      await recorder("evidence", {
        sessionId: session.id, event: { sessionId: session.id, kind: "coverage", coverage: "unavailable" },
      });
      return false;
    }
  }
  return true;
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || message?.target !== "worker") return;
  let task: Promise<unknown>;
  if (sender.url === popupUrl && !sender.tab) {
    task = message.kind === "download" ? action(message) : serialize(() => action(message));
  }
  else if (sender.url === offscreenUrl && !sender.tab && message.kind === "changed") task = serialize(refresh);
  else if (message.kind === "captionLease" || message.kind === "captions") task = captions(message, sender);
  else return;
  void task.then(
    (value) => respond({ ok: true, value }),
    (error: unknown) => respond({ ok: false, error: error instanceof Error ? error.message : "CTTL could not complete that action." }),
  );
  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void serialize(() => endTab(tabId, "The recorded tab closed.")).catch(() => undefined);
});
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === "loading" || change.url) {
    void serialize(() => endTab(tabId, "The recorded tab navigated.", true)).catch(() => undefined);
  }
});
chrome.downloads.onChanged.addListener((change) => {
  if (change.state?.current === "complete" || change.state?.current === "interrupted") {
    void serialize(async () => {
      if (await recorderExists()) await recorder("releaseDownload", { id: change.id });
    }).catch(() => undefined);
  }
});
chrome.runtime.onStartup.addListener(() => { void serialize(refresh).catch(() => undefined); });
