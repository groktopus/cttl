# 011. Select a tab recording mode and download portable media

Status: accepted for scoped implementation, December 26, 2026 (America/New_York). The factory reviewed PR #5 at `090455a` under the workflow adopted in PR #6. Review confirmed the requested formats, session-scoped mode, local processing, compatibility with saved audio, and explicit recovery gates. This decision extends [ADR 010](010-scope-the-local-first-release.md). Implementation evidence is pending.

## User-facing behavior

[ADR 013](013-keep-user-initiated-downloads.md) retains the user-initiated download for this package contract.

[ADR 014](014-remember-recording-preferences.md) makes audio only the first-use default and restores the last explicit mode and Meet caption choices on subsequent starts.

The popup offers one mode choice before **Start recording**. **Audio only** is the default for a new recording. **Audio + video** is an explicit choice for the current tab. Beginning Start locks the mode through recording and saving. While active, show the selected mode beside the recording status and offer Stop. Keep the single toolbar recording indicator and the existing Recordings view.

| Mode | Capture | ZIP contents |
| --- | --- | --- |
| Audio only | Audio rendered by the selected tab | `audio.mp3` and `meeting.yaml` |
| Audio + video | Audio and rendered picture from the same selected tab | `video.mp4` and `meeting.yaml` |

Both modes work locally and require a user-invoked start. In video mode, explain before Start that visible content such as chats or participant tiles can appear in the recording. Capture scope is limited to the selected tab. Direct microphone, camera, desktop and other-tab capture are outside this scope. Native caption evidence retains its independent opt-in and provenance. Selecting video does not enable structured chat collection.

## Capture and export design

Bind the selected mode and target tab to the session before acquiring media. Enforce the mode in the coordinator and offscreen runtime as well as the popup. Audio-only acquisition requests and persists zero video tracks. Video acquisition requires both tab tracks. Check encoder and track availability before reporting active capture. On unsupported video, explain the failure and let the user explicitly choose audio only. On tab close, navigation or required track loss, stop and preserve safely committed media as interrupted. Qualify navigation and tab-switch behavior before enabling video, including the race between media delivery and notification of a changed document.

Use the existing local journal and export path. For audio-only sessions, retain WebM/Opus as the internal source and transcode to MP3 locally at download, including audio saved by v0.0.1. Bundle a qualified local encoder with the extension. For video, first evaluate Chrome recording directly to MP4 with H.264 and AAC. Use that path only where normal stop and interrupted recovery both produce playable synchronized output. If direct MP4 fails qualification, evaluate recoverable source segments and bounded local conversion before choosing a supported video path. Report an export error and keep the source available for retry when the requested file cannot be produced. [Chrome tab capture](https://developer.chrome.com/docs/extensions/reference/api/tabCapture) · [Browser codec support](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Codec_selection#audio_codecs)

Update the next package schema to name the actual file, container, codecs, selected mode, track coverage and timing on the exported timeline. Keep source chunk hashes distinct from export-file integrity. Preserve the meaning of existing session rows and already downloaded v0.0.1 bundles. Conversion is part of producing the local download. It requires no account, cloud service or new capture source.

The scoped export path can remux the captured MP4 to correct timing while preserving the encoded packets and the original journal. After a local calibration and user review of a corrected sample, Magnus directed applying a fixed 75 ms picture delay on video exports. The sidecar records the applied value. This is a constant correction rather than per-session offset detection or drift compensation.

## Limits and qualification

Keep the existing audio budget. For the video proof, evaluate a 720p, 30 fps ceiling, storage headroom before Start, and an explicit byte and duration limit. Record measured bitrate, memory and temporary export space before deciding user-facing video limits. Bound export memory on long and recovered sessions. Stop when the quota or recording budget is reached and keep the safely committed portion available. Preserve user-managed deletion and never clear older recordings to make space for a new one.

Use synthetic tab sources to verify audio-only starts without a video track, MP3 export from a v0.0.1 session, MP4 with both expected tracks and audio/video sync, and both formats after normal stop and forced Chrome exit. Verify the selector stays locked across popup close and reopen, that unsupported video and failed conversions are visible, and that target navigation, track loss, quota and long recordings preserve the capture boundary. Validate files with an independent decoder and test playback and seeking in ordinary tools. Prove the download flow offline. Record browser versions, operating systems, limits and the codec path that passed. The qualifying proof can select dependencies and formats within this boundary after approval and merge.
