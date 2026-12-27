import assert from "node:assert/strict";
import test from "node:test";
import { meetingZip, sidecar, zip } from "../dist/package.js";

const session = {
  id: "sample",
  title: "Synthetic meeting\nnew_key: false",
  startedAt: Date.UTC(2026, 0, 1),
  endedAt: Date.UTC(2026, 0, 1, 0, 0, 2),
  mime: "audio/webm;codecs=opus",
  mediaEndMs: 1000,
  state: "interrupted",
  reason: "Chrome closed.",
  captions: "observed",
};
const media = {
  name: "audio.mp3",
  blob: new Blob(["exported"], { type: "audio/mpeg" }),
  sha256: "0123456789abcdef",
  tracks: [{ kind: "audio", codec: "mp3", firstPtsMs: 0, lastPacketEndMs: 975, channels: 2, sampleRate: 48000 }],
};
const chunks = [{ sequence: 0, endMs: 1000, audio: new Blob(["first"]) },
  { sequence: 1, endMs: 1000, audio: new Blob(["second"]) }];

test("sidecar preserves source labels, revisions, chronology limits and incomplete coverage", () => {
  const evidence = ["hello", "hello again"].map((text, sequence) => ({
    kind: "caption", sequence, text, observationId: "observed-node", elapsedMs: 600 + sequence,
    speaker: 'Sample "speaker"',
  }));
  const yaml = sidecar(session, chunks, evidence, media);
  assert(yaml.includes('title: "Synthetic meeting\\nnew_key: false"'));
  assert(yaml.includes("from_approximate_ms: 1000"));
  assert(yaml.includes("until_ms: null"));
  assert(yaml.includes('source_speaker_label: "Sample \\"speaker\\""'));
  assert.equal(yaml.match(/speech_time_ms: null/g).length, 2);
  assert.equal(yaml.match(/observation_id: "observed-node"/g).length, 2);
  assert(yaml.indexOf('text: "hello"') < yaml.indexOf('text: "hello again"'));
});

test("meeting ZIP holds ordered audio and the versioned YAML sidecar", async () => {
  const archive = new Uint8Array(await (await meetingZip(session, chunks, [], media)).arrayBuffer());
  const view = new DataView(archive.buffer);
  const decoder = new TextDecoder();
  let offset = 0;
  const files = [];
  while (view.getUint32(offset, true) === 0x04034b50) {
    const nameSize = view.getUint16(offset + 26, true);
    const start = offset + 30 + nameSize;
    const size = view.getUint32(offset + 18, true);
    files.push([decoder.decode(archive.slice(offset + 30, start)), decoder.decode(archive.slice(start, start + size))]);
    offset = start + size;
  }
  assert.equal(view.getUint32(offset, true), 0x02014b50);
  assert.deepEqual(files.map(([file]) => file), ["audio.mp3", "meeting.yaml"]);
  assert.equal(files[0][1], "exported");
  assert.match(files[1][1], /^schema_version: 2\n/);
  assert.match(files[1][1], /duration_ms: 975/);
  assert.match(files[1][1], /approximate_committed_end_ms: 1000/);
  assert.match(files[1][1], /sha256: 0123456789abcdef/);
  assert.match(files[1][1], /evidence: \[\]/);
});

test("stored ZIP entries have the standard CRC-32 for known bytes", async () => {
  const archive = await zip([{ name: "sample", blob: new Blob(["123456789"]) }]);
  const view = new DataView(await archive.arrayBuffer());
  assert.equal(view.getUint32(14, true), 0xcbf43926);
});
