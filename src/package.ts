import type { Chunk, Evidence, Session } from "./model.js";

const encoder = new TextEncoder();
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
  return n >>> 0;
});

async function crc32(blob: Blob): Promise<number> {
  let crc = 0xffffffff;
  for await (const bytes of blob.stream() as unknown as AsyncIterable<Uint8Array>) {
    for (const byte of bytes) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 255];
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Stored ZIP entries keep the compressed media as Blob ranges during export.
export async function zip(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const local: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let offset = 0;
  let directorySize = 0;
  for (const { name, blob } of files) {
    const nameBytes = encoder.encode(name);
    const crc = await crc32(blob);
    const header = new DataView(new ArrayBuffer(30));
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(12, 33, true);
    header.setUint32(14, crc, true);
    header.setUint32(18, blob.size, true);
    header.setUint32(22, blob.size, true);
    header.setUint16(26, nameBytes.length, true);
    local.push(header.buffer, nameBytes, blob);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    new Uint8Array(entry.buffer).set(new Uint8Array(header.buffer, 10, 18), 12);
    entry.setUint32(42, offset, true);
    directory.push(entry.buffer, nameBytes);
    offset += 30 + nameBytes.length + blob.size;
    directorySize += 46 + nameBytes.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...local, ...directory, end.buffer], { type: "application/zip" });
}

export interface ExportTrack {
  kind: "audio" | "video";
  codec: string | null;
  firstPtsMs: number | null;
  lastPacketEndMs: number | null;
  channels?: number;
  sampleRate?: number;
  width?: number;
  height?: number;
  fps?: number | null;
}

export interface ExportMedia {
  name: "audio.mp3" | "video.mp4";
  blob: Blob;
  sha256: string;
  pictureDelayMs?: number;
  tracks: ExportTrack[];
}

export function sidecar(session: Session, chunks: Chunk[], evidence: Evidence[], media: ExportMedia): string {
  const quote = (value: string | undefined | null) => JSON.stringify(value ?? null);
  const iso = (value: number | undefined) => quote(value === undefined ? null : new Date(value).toISOString());
  const mode = session.mode ?? "audio";
  const firstPacket = Math.min(...media.tracks.map((track) => track.firstPtsMs ?? Infinity));
  const lastPacket = Math.max(...media.tracks.map((track) => track.lastPacketEndMs ?? -Infinity));
  const duration = Number.isFinite(firstPacket) && Number.isFinite(lastPacket) ? lastPacket - firstPacket : "null";
  const lines = [
    "schema_version: 2",
    `session_id: ${quote(session.id)}`,
    `title: ${quote(session.title)}`,
    `started_at: ${iso(session.startedAt)}`,
    `ended_at: ${iso(session.endedAt)}`,
    `recovered_at: ${iso(session.recoveredAt)}`,
    `state: ${session.state}`,
    `terminal_reason: ${quote(session.reason)}`,
    `mode: ${mode}`,
    "timeline:",
    `  capture_clock_origin_utc: ${iso(session.captureOriginUtcMs)}`,
    "  observation_clock: capture_elapsed_monotonic",
    "  media_clock: exported_container_presentation_timestamps",
    "  media_to_capture_offset_ms: null",
    "media:",
    `  file: ${media.name}`,
    `  mime_type: ${media.blob.type}`,
    `  bytes: ${media.blob.size}`,
    `  sha256: ${media.sha256}`,
    `  duration_ms: ${duration}`,
    "  direct_microphone: false",
  ];
  if (media.pictureDelayMs !== undefined) lines.push(`  picture_delay_ms: ${media.pictureDelayMs}`);
  lines.push(
    "  tracks:",
  );
  for (const track of media.tracks) {
    lines.push(
      `    - type: ${track.kind}`, `      codec: ${quote(track.codec)}`,
      `      source: ${track.kind === "video" ? "rendered_tab_video" : "mixed_tab_audio"}`,
      `      first_pts_ms: ${track.firstPtsMs}`, `      last_packet_end_ms: ${track.lastPacketEndMs}`,
    );
    if (track.kind === "audio") lines.push(`      channels: ${track.channels}`, `      sample_rate_hz: ${track.sampleRate}`);
    else lines.push(
      `      width: ${track.width}`, `      height: ${track.height}`,
      `      requested_max_fps: ${session.videoFrameRateLimit ?? "null"}`, `      observed_prefix_fps: ${track.fps}`,
    );
  }
  lines.push(
    "source_journal:",
    `  mime_type: ${quote(session.mime)}`,
    "  timing_basis: recorder_delivery_monotonic_estimate",
    `  approximate_committed_end_ms: ${session.mediaEndMs}`,
    "  chunks:",
  );
  for (const chunk of chunks) {
    lines.push(
      `    - sequence: ${chunk.sequence}`, `      bytes: ${chunk.audio.size}`,
      `      sha256: ${quote(chunk.sha256)}`, `      observed_end_ms: ${chunk.endMs}`,
    );
  }
  lines.push(
    "coverage:", "  tab_audio: captured", `  tab_video: ${mode === "video" ? "captured" : "disabled"}`,
    `  captions: ${session.captions}`, `  interrupted: ${session.state === "interrupted"}`,
  );
  if (session.state === "interrupted") {
    lines.push("  last_known_gap:", `    from_approximate_ms: ${session.mediaEndMs}`, "    until_ms: null", `    reason: ${quote(session.reason)}`);
  }
  if (!evidence.length) lines.push("evidence: []");
  else lines.push("evidence:");
  for (const event of evidence) {
    lines.push(
      `  - sequence: ${event.sequence}`, `    type: ${event.kind}`, "    source: google_meet_dom",
      `    observed_elapsed_ms: ${event.elapsedMs}`,
    );
    if (event.kind === "coverage") lines.push(`    coverage: ${event.coverage}`);
    else lines.push(
      "    correlation: adapter_observed_dom_node",
      `    observation_id: ${quote(event.observationId)}`, `    source_speaker_label: ${quote(event.speaker)}`,
      `    text: ${quote(event.text)}`, "    speech_time_ms: null",
    );
  }
  return lines.join("\n") + "\n";
}

export function meetingZip(session: Session, chunks: Chunk[], evidence: Evidence[], media: ExportMedia): Promise<Blob> {
  return zip([
    { name: media.name, blob: media.blob },
    { name: "meeting.yaml", blob: new Blob([sidecar(session, chunks, evidence, media)], { type: "application/yaml" }) },
  ]);
}
