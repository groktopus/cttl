export const VIDEO_WIDTH = 1920;
export const VIDEO_HEIGHT = 1080;

export interface VideoProfile {
  mimeType: string;
  fps: 30 | 60;
  bitrate: number;
}

const fullRateCodec = "avc1.42002a";
const fullRate: VideoProfile = { mimeType: `video/mp4;codecs=${fullRateCodec},mp4a.40.2`, fps: 60, bitrate: 3_800_000 };
const standardMimes = ["video/mp4;codecs=avc1.420028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2"];

export function standardVideoProfile(canRecord: (mime: string) => boolean): VideoProfile | undefined {
  const mimeType = standardMimes.find(canRecord);
  return mimeType ? { mimeType, fps: 30, bitrate: 2_700_000 } : undefined;
}

async function supportsFullRate(
  probe: (config: VideoEncoderConfig) => Promise<Pick<VideoEncoderSupport, "supported">>,
): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    // A tab-capture stream ID has a short lifetime. An unavailable or slow capability probe falls back.
    const deadline = new Promise<false>((resolve) => { timer = setTimeout(() => resolve(false), 500); });
    const capable = probe({
      codec: fullRateCodec,
      width: VIDEO_WIDTH,
      height: VIDEO_HEIGHT,
      bitrate: fullRate.bitrate,
      framerate: fullRate.fps,
      hardwareAcceleration: "prefer-hardware",
    }).then((result) => result.supported === true);
    return await Promise.race([capable, deadline]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function selectVideoProfile(
  canRecord: (mime: string) => boolean,
  probe?: Parameters<typeof supportsFullRate>[0],
): Promise<VideoProfile | undefined> {
  if (probe && canRecord(fullRate.mimeType) && await supportsFullRate(probe)) return fullRate;
  return standardVideoProfile(canRecord);
}
