import { begin, commitChunk, finish, putEvidence, readBundle } from "./journal.js";
import { meetingZip } from "./package.js";
import { CHUNK_MS, MAX_DURATION_MS, type CaptureStatus, type Session } from "./model.js";

interface Recording {
  session: Session;
  recorder: MediaRecorder;
  stream: MediaStream;
  output: AudioContext;
  origin: number;
  previousEnd: number;
  sequence: number;
  queued: number;
  writes: Promise<void>;
  done: Promise<void>;
  resolveDone: () => void;
  timer: number;
  reason?: string;
  failed?: boolean;
}

let active: Recording | undefined;
let phase: CaptureStatus["phase"] = "idle";
let exportUrl: string | undefined;
let exportId: number | undefined;
let exportTimer: number | undefined;
let packaging = false;

function status(): CaptureStatus {
  return { session: active?.session ?? null, phase };
}

function notify(): void {
  void chrome.runtime.sendMessage({ target: "worker", kind: "changed" }).catch(() => undefined);
}

function stop(reason?: string): Promise<void> {
  const recording = active;
  if (!recording) return Promise.resolve();
  recording.reason ??= reason;
  phase = "saving";
  notify();
  if (recording.recorder.state !== "inactive") recording.recorder.stop();
  return recording.done;
}

async function finalize(recording: Recording): Promise<void> {
  clearTimeout(recording.timer);
  recording.stream.getTracks().forEach((track) => track.stop());
  void recording.output.close().catch(() => undefined);
  try {
    await recording.writes;
    await finish(recording.session.id, recording.reason);
  } catch {
    // A live status check reconciles unfinished rows if storage becomes available again.
  } finally {
    active = undefined;
    phase = "idle";
    recording.resolveDone();
    notify();
  }
}

async function start(message: { streamId: string; tabId: number; title: string; captions: boolean }): Promise<Session> {
  if (phase !== "idle") throw new Error("A recording is already in progress.");
  phase = "starting";
  let stream: MediaStream | undefined;
  let playback: AudioContext | undefined;
  let session: Session | undefined;
  try {
    const constraint = { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: message.streamId } };
    stream = await navigator.mediaDevices.getUserMedia({ audio: constraint as MediaTrackConstraints, video: false });
    if (!stream.getAudioTracks().some((track) => track.readyState === "live")) throw new Error("This tab has no available audio stream.");
    playback = new AudioContext();
    playback.createMediaStreamSource(stream).connect(playback.destination);
    await playback.resume();
    const recorder = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus", audioBitsPerSecond: 64_000 });
    session = {
      id: crypto.randomUUID(), title: message.title, tabId: message.tabId, startedAt: Date.now(),
      mediaStartMs: 0, mediaEndMs: 0, state: "recording", mime: recorder.mimeType,
      chunks: 0, bytes: 0, captions: message.captions ? "waiting" : "disabled", events: 0,
    };
    await begin(session);
    let resolveDone!: () => void;
    const done = new Promise<void>((resolve) => { resolveDone = resolve; });
    const recording: Recording = {
      session, recorder, stream, output: playback, origin: performance.now(), sequence: 0,
      previousEnd: 0, queued: 0, writes: Promise.resolve(), done, resolveDone, timer: 0,
    };
    recorder.addEventListener("dataavailable", (event) => {
      if (!event.data.size || recording.failed) return;
      if (recording.queued + event.data.size > 8 * 1024 * 1024) {
        recording.failed = true;
        void stop("Audio could not be saved fast enough.");
        return;
      }
      const endMs = Math.max(recording.previousEnd, Math.round(performance.now() - recording.origin));
      const chunk = { sessionId: recording.session.id, sequence: recording.sequence++, startMs: recording.previousEnd, endMs, audio: event.data };
      recording.previousEnd = endMs;
      recording.queued += event.data.size;
      recording.writes = recording.writes.then(async () => {
        if (!recording.failed) await commitChunk(chunk);
      }).catch((error: unknown) => {
        recording.failed = true;
        void stop(error instanceof Error && error.message.startsWith("Recording storage is full")
          ? error.message : "Chrome could not save more audio. Previously saved audio is available if storage can be read.");
      }).finally(() => { recording.queued -= event.data.size; });
    });
    recorder.addEventListener("stop", () => {
      phase = "saving";
      if (stream?.getAudioTracks().every((track) => track.readyState === "ended")) {
        recording.reason ??= "The tab audio ended.";
      }
      void finalize(recording);
    }, { once: true });
    recorder.addEventListener("error", () => { void stop("Chrome stopped the audio recorder."); });
    for (const track of stream.getAudioTracks()) {
      track.addEventListener("ended", () => { void stop("The tab audio ended."); }, { once: true });
    }
    if (!stream.getAudioTracks().some((track) => track.readyState === "live")) throw new Error("The tab audio ended while starting.");
    recorder.start(CHUNK_MS);
    active = recording;
    phase = "recording";
    recording.timer = window.setTimeout(() => { void stop("The recording reached its four-hour limit."); }, MAX_DURATION_MS);
    notify();
    return session;
  } catch (error) {
    stream?.getTracks().forEach((track) => track.stop());
    if (playback) void playback.close().catch(() => undefined);
    phase = "idle";
    if (session) await finish(session.id, "Capture could not start.").catch(() => undefined);
    notify();
    throw error;
  }
}

function revokeExport(): void {
  if (exportUrl) URL.revokeObjectURL(exportUrl);
  clearTimeout(exportTimer);
  exportUrl = undefined;
  exportId = undefined;
  exportTimer = undefined;
}

async function handle(message: Record<string, unknown>): Promise<unknown> {
  switch (message.kind) {
    case "status": return status();
    case "start": return start(message as unknown as Parameters<typeof start>[0]);
    case "stop": return stop(typeof message.reason === "string" ? message.reason : undefined);
    case "evidence": {
      if (active?.session.id !== message.sessionId || phase !== "recording") return false;
      const event = message.event as Parameters<typeof putEvidence>[0];
      return putEvidence({ ...event, elapsedMs: Math.round(performance.now() - active!.origin) });
    }
    case "package": {
      if (exportUrl || packaging) throw new Error("A meeting download is already being prepared.");
      packaging = true;
      try {
        const { session, chunks, evidence } = await readBundle(String(message.id));
        exportUrl = URL.createObjectURL(await meetingZip(session, chunks, evidence));
        exportTimer = window.setTimeout(revokeExport, 30 * 60 * 1_000);
        return { url: exportUrl };
      } finally {
        packaging = false;
      }
    }
    case "bindDownload":
      if (exportUrl === message.url && typeof message.id === "number") exportId = message.id;
      return;
    case "releaseDownload":
      if (exportId === message.id || (typeof message.url === "string" && exportUrl === message.url)) revokeExport();
      return;
    default: throw new Error("Unknown recorder action.");
  }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || sender.tab || sender.url !== chrome.runtime.getURL("worker.js")
      || message?.target !== "recorder") return;
  void handle(message).then(
    (value) => respond({ ok: true, value }),
    (error: unknown) => respond({ ok: false, error: error instanceof Error ? error.message : "Recording action failed." }),
  );
  return true;
});
