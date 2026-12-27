export const CHUNK_MS = 1_000;
export const MAX_BYTES = 256 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 1024 * 1024 * 1024;
export const MAX_VIDEO_DURATION_MS = 90 * 60 * 1000;
export const MAX_DURATION_MS = 4 * 60 * 60 * 1000;
export const MAX_CAPTIONS = 6_000;
export const MAX_CAPTION_LENGTH = 1_000;
export const MAX_VIDEO_SYNC_MS = 500;

export function isVideoSyncMs(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && Math.abs(value) <= MAX_VIDEO_SYNC_MS;
}

export type RecordingMode = "audio" | "video";

export function isRecordingMode(value: unknown): value is RecordingMode {
  return value === "audio" || value === "video";
}

export type Coverage = "disabled" | "waiting" | "observed" | "unavailable";

export interface Session {
  id: string;
  title: string;
  tabId: number;
  startedAt: number;
  endedAt?: number;
  recoveredAt?: number;
  mode?: RecordingMode;
  videoFrameRateLimit?: 30 | 60;
  captureOriginUtcMs?: number;
  mediaStartMs: number;
  mediaEndMs: number;
  state: "recording" | "saved" | "interrupted";
  reason?: string;
  mime: string;
  chunks: number;
  bytes: number;
  captions: Coverage;
  events: number;
}

export interface Chunk {
  sessionId: string;
  sequence: number;
  captureOriginUtcMs?: number;
  startMs: number;
  endMs: number;
  audio: Blob;
  sha256?: string;
}

export interface Evidence {
  sessionId: string;
  sequence: number;
  elapsedMs: number;
  kind: "caption" | "coverage";
  text?: string;
  speaker?: string;
  observationId?: string;
  coverage?: Coverage;
}

export interface CaptureStatus {
  session: Session | null;
  phase: "idle" | "starting" | "recording" | "saving";
}

export function isMeet(url: string | undefined): boolean {
  return typeof url === "string" && /^https:\/\/meet\.google\.com\/[^/?#]+/.test(url);
}
