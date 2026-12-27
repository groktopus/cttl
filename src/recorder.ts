import { begin, commitChunk, finish, putEvidence, readBundle, sessions } from "./journal.js";
import { meetingZip } from "./package.js";
import { selectVideoProfile, standardVideoProfile, VIDEO_HEIGHT, VIDEO_WIDTH, type VideoProfile } from "./video-profile.js";
import { CHUNK_MS, MAX_DURATION_MS, MAX_VIDEO_BYTES, MAX_VIDEO_DURATION_MS, isRecordingMode, isVideoSyncMs, type CaptureStatus, type RecordingMode, type Session } from "./model.js";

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
  discardTail?: boolean;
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

function stop(reason?: string, discardTail = false): Promise<void> {
  const recording = active;
  if (!recording) return Promise.resolve();
  recording.reason ??= reason;
  recording.discardTail ||= discardTail;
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

const audioMime = "audio/webm;codecs=opus";
const canRecord = (mime: string) => MediaRecorder.isTypeSupported(mime);

function createRecorder(stream: MediaStream, profile?: VideoProfile): MediaRecorder {
  const options: MediaRecorderOptions & { videoKeyFrameIntervalDuration?: number } = {
    mimeType: profile?.mimeType ?? audioMime,
    audioBitsPerSecond: 64_000,
  };
  if (profile) {
    options.videoBitsPerSecond = profile.bitrate;
    options.videoKeyFrameIntervalDuration = CHUNK_MS;
  }
  return new MediaRecorder(stream, options);
}

async function checkVideoStorage(): Promise<void> {
  const reserve = 64 * 1024 * 1024;
  const used = (await sessions()).reduce((sum, row) => sum + (row.mode === "video" ? row.bytes : 0), 0);
  const { quota, usage } = await navigator.storage.estimate();
  if (MAX_VIDEO_BYTES - used < reserve || (quota !== undefined && usage !== undefined && quota - usage < reserve)) {
    throw new Error("There isn’t enough room for tab video. Download and delete an older recording, or choose Audio only.");
  }
}

async function start(message: { streamId: string; tabId: number; title: string; captions: boolean; mode: RecordingMode }): Promise<Session> {
  if (phase !== "idle") throw new Error("A recording is already in progress.");
  if (!isRecordingMode(message.mode)) throw new Error("Choose a recording mode before starting.");
  const video = message.mode === "video";
  phase = "starting";
  let stream: MediaStream | undefined;
  let playback: AudioContext | undefined;
  let session: Session | undefined;
  try {
    const probe = globalThis.VideoEncoder?.isConfigSupported?.bind(globalThis.VideoEncoder);
    let profile = video ? await selectVideoProfile(canRecord, probe) : undefined;
    if (video && !profile) throw new Error("This Chrome installation can’t record H.264/AAC video. Choose Audio only.");
    const source = { chromeMediaSource: "tab", chromeMediaSourceId: message.streamId };
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { mandatory: source } as MediaTrackConstraints,
      video: profile
        ? {
          mandatory: {
            ...source,
            minWidth: VIDEO_WIDTH, maxWidth: VIDEO_WIDTH,
            minHeight: VIDEO_HEIGHT, maxHeight: VIDEO_HEIGHT,
            maxFrameRate: profile.fps,
          },
        } as MediaTrackConstraints
        : false,
    });
    const hasTracks = () => stream?.getAudioTracks().some((track) => track.readyState === "live")
      && (!video || stream.getVideoTracks().some((track) => track.readyState === "live"));
    if (!hasTracks() || (!video && stream.getVideoTracks().length)) throw new Error("Chrome didn’t provide the requested tab tracks.");
    if (video) await checkVideoStorage();
    playback = new AudioContext();
    playback.createMediaStreamSource(stream).connect(playback.destination);
    await playback.resume();
    let recorder: MediaRecorder;
    try {
      recorder = createRecorder(stream, profile);
    } catch (error) {
      const fallback = profile?.fps === 60 ? standardVideoProfile(canRecord) : undefined;
      if (!fallback) throw error;
      const [track] = stream.getVideoTracks();
      await track.applyConstraints({
        width: { exact: VIDEO_WIDTH }, height: { exact: VIDEO_HEIGHT }, frameRate: { max: fallback.fps },
      });
      profile = fallback;
      recorder = createRecorder(stream, profile);
    }
    session = {
      id: crypto.randomUUID(), title: message.title, tabId: message.tabId, startedAt: Date.now(),
      mode: message.mode, videoFrameRateLimit: profile?.fps,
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
      if (!event.data.size || recording.failed || recording.discardTail) return;
      if (recording.queued + event.data.size > 8 * 1024 * 1024) {
        recording.failed = true;
        void stop("Media could not be saved fast enough.");
        return;
      }
      const endMs = Math.max(recording.previousEnd, Math.round(performance.now() - recording.origin));
      const chunk = {
        sessionId: recording.session.id, sequence: recording.sequence++, startMs: recording.previousEnd,
        captureOriginUtcMs: session?.captureOriginUtcMs, endMs, audio: event.data,
      };
      recording.previousEnd = endMs;
      recording.queued += event.data.size;
      recording.writes = recording.writes.then(async () => {
        if (!recording.failed) await commitChunk(chunk);
      }).catch((error: unknown) => {
        recording.failed = true;
        void stop(error instanceof Error && error.message.startsWith("Recording storage is full")
          ? error.message : "Chrome could not save more media. Previously saved media is available if storage can be read.");
      }).finally(() => { recording.queued -= event.data.size; });
    });
    recorder.addEventListener("stop", () => {
      phase = "saving";
      if (!hasTracks()) recording.reason ??= "A required tab track ended.";
      void finalize(recording);
    }, { once: true });
    recorder.addEventListener("error", () => { void stop("Chrome stopped the audio recorder."); });
    for (const track of stream.getTracks()) {
      track.addEventListener("ended", () => { void stop("A required tab track ended."); }, { once: true });
    }
    if (!hasTracks()) throw new Error("A required tab track ended while starting.");
    recording.origin = performance.now();
    session.captureOriginUtcMs = Date.now();
    recorder.start(CHUNK_MS);
    active = recording;
    phase = "recording";
    recording.timer = window.setTimeout(
      () => { void stop(video ? "The recording reached its 90-minute video limit." : "The recording reached its four-hour audio limit."); },
      video ? MAX_VIDEO_DURATION_MS : MAX_DURATION_MS,
    );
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
    case "stop": return stop(typeof message.reason === "string" ? message.reason : undefined, message.discardTail === true);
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
        const source = new Blob(chunks.map((chunk) => chunk.audio), { type: session.mime });
        const { prepareMedia } = await import("./transcode.js");
        const pictureDelayMs = message.pictureDelayMs ?? 0;
        if (!isVideoSyncMs(pictureDelayMs)) throw new Error("Invalid video sync adjustment.");
        const media = await prepareMedia(source, session.mode ?? "audio", pictureDelayMs);
        exportUrl = URL.createObjectURL(await meetingZip(session, chunks, evidence, media));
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
