import {
  ALL_FORMATS, AppendOnlyStreamTarget, BlobSource, Conversion, EncodedAudioPacketSource,
  EncodedPacketSink, EncodedVideoPacketSource, Input, MP4, Mp3OutputFormat, Mp4OutputFormat, Output,
} from "mediabunny";
import { registerMp3Encoder } from "@mediabunny/mp3-encoder";
import { sha256 } from "@noble/hashes/sha2.js";
import { isVideoSyncMs, MAX_VIDEO_BYTES, type RecordingMode } from "./model.js";
import type { ExportMedia, ExportTrack } from "./package.js";

let mp3Ready = false;

async function makeMp3(source: Blob): Promise<Blob> {
  if (!mp3Ready) {
    Reflect.set(globalThis, Symbol.for("@mediabunny/mp3-encoder:workerUrl"),
      new URL("./mediabunny-mp3-encoder.worker.js", import.meta.url));
    registerMp3Encoder();
    mp3Ready = true;
  }

  const input = new Input({ source: new BlobSource(source), formats: ALL_FORMATS });
  const collector = collectMedia("audio/mpeg", 192 * 1024 * 1024);
  try {
    const output = new Output({ format: new Mp3OutputFormat({ xingHeader: false }), target: collector.target });
    const conversion = await Conversion.init({ input, output, audio: { codec: "mp3", bitrate: 96_000 } });
    if (!conversion.isValid || conversion.discardedTracks.length) {
      throw new Error("Chrome couldn’t decode the complete saved audio for an MP3 download.");
    }
    await conversion.execute();
    return collector.blob();
  } finally {
    input.dispose();
  }
}

function collectMedia(type: string, maxBytes: number) {
  const parts: Blob[] = [];
  let stored = 0;
  let buffer = new Uint8Array(1024 * 1024);
  let used = 0;
  const target = new AppendOnlyStreamTarget(new WritableStream<Uint8Array>({
    write(bytes) {
      stored += bytes.byteLength;
      if (stored > maxBytes) throw new Error("The media exceeds the download size limit.");
      let offset = 0;
      while (offset < bytes.length) {
        const length = Math.min(buffer.length - used, bytes.length - offset);
        buffer.set(bytes.subarray(offset, offset + length), used);
        used += length;
        offset += length;
        if (used === buffer.length) {
          parts.push(new Blob([buffer]));
          buffer = new Uint8Array(buffer.length);
          used = 0;
        }
      }
    },
    close() {
      if (used) parts.push(new Blob([buffer.subarray(0, used)]));
    },
  }));
  return { target, blob: () => new Blob(parts, { type }) };
}

async function shiftVideoSync(source: Blob, pictureDelayMs: number): Promise<Blob> {
  const input = new Input({ source: new BlobSource(source), formats: [MP4] });
  const collector = collectMedia("video/mp4", MAX_VIDEO_BYTES + 64 * 1024 * 1024);
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "fragmented" }), target: collector.target });
  try {
    const [video, audio] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack()]);
    if (!video || !audio || await video.getCodec() !== "avc" || await audio.getCodec() !== "aac") {
      throw new Error("Video sync needs a recording with H.264 video and AAC audio.");
    }
    const [videoConfig, audioConfig] = await Promise.all([video.getDecoderConfig(), audio.getDecoderConfig()]);
    if (!videoConfig || !audioConfig) throw new Error("CTTL could not read the saved track formats.");

    const picture = new EncodedVideoPacketSource("avc");
    const sound = new EncodedAudioPacketSource("aac");
    output.addVideoTrack(picture);
    output.addAudioTrack(sound);
    const delays = { video: Math.max(0, pictureDelayMs) / 1_000, audio: Math.max(0, -pictureDelayMs) / 1_000 };
    await output.start();
    await Promise.all([
      (async () => {
        for await (const packet of new EncodedPacketSink(video).packets()) {
          await picture.add(packet.clone({ timestamp: packet.timestamp + delays.video }), { decoderConfig: videoConfig });
        }
        picture.close();
      })(),
      (async () => {
        for await (const packet of new EncodedPacketSink(audio).packets()) {
          await sound.add(packet.clone({ timestamp: packet.timestamp + delays.audio }), { decoderConfig: audioConfig });
        }
        sound.close();
      })(),
    ]);
    await output.finalize();
    return collector.blob();
  } catch (error) {
    await output.cancel().catch(() => undefined);
    throw error;
  } finally {
    input.dispose();
  }
}

function milliseconds(seconds: number): number | null {
  return Number.isFinite(seconds) ? Math.round(seconds * 1000) : null;
}

async function inspect(blob: Blob): Promise<ExportTrack[]> {
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
  try {
    return await Promise.all((await input.getTracks()).map(async (track): Promise<ExportTrack> => {
      const [codec, start, end] = await Promise.all([track.getCodec(), track.getFirstTimestampOrNull(), track.computeDurationOrNull()]);
      const timing = {
        codec,
        firstPtsMs: start === null ? null : milliseconds(start),
        lastPacketEndMs: end === null ? null : milliseconds(end),
      };
      if (track.isVideoTrack()) {
        const [width, height, stats] = await Promise.all([
          track.getDisplayWidth(), track.getDisplayHeight(), track.computePacketStats(120),
        ]);
        const fps = Number.isFinite(stats.averagePacketRate) ? Number(stats.averagePacketRate.toFixed(2)) : null;
        return { kind: "video", ...timing, width, height, fps };
      }
      if (track.isAudioTrack()) {
        const [channels, sampleRate] = await Promise.all([track.getNumberOfChannels(), track.getSampleRate()]);
        return { kind: "audio", ...timing, channels, sampleRate };
      }
      throw new Error("Unexpected track in the downloaded media.");
    }));
  } finally {
    input.dispose();
  }
}

async function contentHash(blob: Blob): Promise<string> {
  const hash = sha256.create();
  const reader = blob.stream().getReader();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      hash.update(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Array.from(hash.digest(), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function prepareMedia(source: Blob, mode: RecordingMode, pictureDelayMs = 0): Promise<ExportMedia> {
  if (!isVideoSyncMs(pictureDelayMs)) throw new Error("Choose a video sync adjustment from −500 to 500 ms.");
  const video = mode === "video";
  let blob = source;
  if (!video) blob = await makeMp3(source);
  else if (pictureDelayMs) blob = await shiftVideoSync(source, pictureDelayMs);
  const [tracks, hash] = await Promise.all([inspect(blob), contentHash(blob)]);
  const audioTrack = tracks.find((track) => track.kind === "audio");
  const videoTrack = tracks.find((track) => track.kind === "video");
  if (tracks.length !== (video ? 2 : 1)
    || audioTrack?.codec !== (video ? "aac" : "mp3")
    || audioTrack.lastPacketEndMs === null
    || (video && (videoTrack?.codec !== "avc" || videoTrack.lastPacketEndMs === null))) {
    throw new Error(`The saved tracks couldn’t produce a complete ${video ? "MP4" : "MP3"} file. The recording is still saved.`);
  }
  return { name: video ? "video.mp4" : "audio.mp3", blob, sha256: hash, tracks,
    pictureDelayMs: video ? pictureDelayMs : undefined };
}
