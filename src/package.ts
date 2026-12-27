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

export function sidecar(session: Session, chunks: Chunk[], evidence: Evidence[]): string {
  const quote = (value: string | undefined) => JSON.stringify(value ?? null);
  const lines = [
    "schema_version: 1",
    `session_id: ${quote(session.id)}`,
    `title: ${quote(session.title)}`,
    `started_at: ${quote(new Date(session.startedAt).toISOString())}`,
    `ended_at: ${quote(session.endedAt ? new Date(session.endedAt).toISOString() : undefined)}`,
    `recovered_at: ${quote(session.recoveredAt ? new Date(session.recoveredAt).toISOString() : undefined)}`,
    `state: ${session.state}`,
    `terminal_reason: ${quote(session.reason)}`,
    "audio:",
    "  file: audio.webm",
    `  mime_type: ${quote(session.mime)}`,
    "  source: mixed_tab_audio",
    "  direct_microphone: false",
    "  timing_basis: recorder_delivery_monotonic_estimate",
    `  approximate_committed_end_ms: ${session.mediaEndMs}`,
    "  chunks:",
  ];
  for (const chunk of chunks) {
    lines.push(
      `    - sequence: ${chunk.sequence}`, `      bytes: ${chunk.audio.size}`,
      `      sha256: ${quote(chunk.sha256)}`, `      observed_end_ms: ${chunk.endMs}`,
    );
  }
  lines.push("coverage:", `  captions: ${session.captions}`, `  interrupted: ${session.state === "interrupted"}`);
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

export function meetingZip(session: Session, chunks: Chunk[], evidence: Evidence[]): Promise<Blob> {
  return zip([
    { name: "audio.webm", blob: new Blob(chunks.map((chunk) => chunk.audio), { type: "audio/webm" }) },
    { name: "meeting.yaml", blob: new Blob([sidecar(session, chunks, evidence)], { type: "application/yaml" }) },
  ]);
}
