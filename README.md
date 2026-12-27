# CTTL

<img src="assets/brand/cttl-mark-tight.png" width="88" alt="CTTL’s teal cuttlefish mascot">

**(pronounced cuddle) Chrome Tab Transcript Listener**

CTTL is a Chrome extension for recording browser meetings and audio-playing tabs. Start and stop from the toolbar, then download or delete saved meetings from the same popup.

A Groktopus product. Capture first: audio and contextual evidence, not a transcription or meeting-management suite. Zglo is the intended first-party destination, with an open, documented artifact boundary for other consumers.

## Try the extension locally

1. Use Node.js 22 or newer. Run `npm ci --ignore-scripts` and `npm run build` from the checkout.
2. In desktop Chrome, open `chrome://extensions`, turn on Developer mode, and load the `dist` folder as an unpacked extension. Pin CTTL to the toolbar.
3. On the meeting tab, open CTTL, choose **Audio only** or **Audio + video**, then select **Start recording**. The toolbar shows **REC** while recording. The mode stays fixed until you stop. Return to the popup to stop or open **Recordings**.

CTTL remembers the recording mode and the separate Google Meet caption choice in the current Chrome profile. A fresh profile starts in **Audio only** with captions off. The popup shows the choices before you start each recording.

Recordings stay in this Chrome profile. **Download meeting** saves a ZIP with `audio.mp3` for audio-only recordings or `video.mp4` for audio plus video, alongside `meeting.yaml`. Existing audio recordings can also be downloaded as MP3. Tab capture includes the sound and, if selected, the picture rendered by the tab. Direct microphone input is unavailable. On Google Meet, the optional caption adapter attempts to capture displayed captions when enabled. Caption markup can change, and live Meet compatibility still needs qualification. Make sure you have permission to record before starting. Download anything you want to keep before removing the extension or clearing the profile.

Video recording requests a fixed 1920 × 1080 output. CTTL targets up to 60 fps when Chrome reports encoder support, with a 30 fps fallback. You can enlarge the tab after starting a recording in a small window. The tab can reflow while the exported frame stays 1080p. The higher video bitrate can reach the existing storage limit sooner.

Video downloads apply a 75 ms picture delay to compensate for the late audio observed in Chrome’s H.264/AAC recording path. This also applies when downloading an earlier recording from the library. The adjustment is recorded in the YAML and leaves the source capture intact.

Run `npm test` for build and package checks. The [architecture guide](docs/README.md) links the first-release plan and qualification status. Contributors and agents must follow [AGENTS.md](AGENTS.md).

The [artwork library](assets/brand/README.md) has the mascot, editable SVGs, and icon exports.

Local downloads use [Mediabunny](https://github.com/Vanilagy/mediabunny) with its [LAME MP3 encoder extension](https://mediabunny.dev/guide/extensions/mp3-encoder), and [noble-hashes](https://github.com/paulmillr/noble-hashes). The build includes their license notices. [LAME source and license](https://lame.sourceforge.io/license.txt).
