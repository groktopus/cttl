import assert from "node:assert/strict";
import test from "node:test";
import { selectVideoProfile } from "../dist/video-profile.js";

test("60 fps requires both the container codec and a supported encoder configuration", async () => {
  const profile = await selectVideoProfile(() => true, async (config) => {
    assert.equal(config.codec, "avc1.42002a");
    assert.deepEqual([config.width, config.height, config.framerate], [1920, 1080, 60]);
    return { supported: true };
  });
  assert.equal(profile.fps, 60);
  assert.match(profile.mimeType, /avc1\.42002a/);
});

test("selects 30 fps when 60 fps is unsupported or cannot be inspected", async () => {
  const probes = [
    () => Promise.resolve({ supported: false }),
    () => Promise.reject(new Error("Chrome capability query failed")),
    undefined,
  ];
  for (const probe of probes) {
    assert.equal((await selectVideoProfile(() => true, probe)).fps, 30);
  }
  assert.equal((await selectVideoProfile((mime) => !mime.includes("42002a"), probes[0])).fps, 30);
  assert.equal(await selectVideoProfile(() => false, probes[0]), undefined);
});
