# CTTL

**(pronounced cuddle) Chrome Tab Transcript Listener**

CTTL is a Chrome extension for recording browser meetings and audio-playing tabs. Start and stop from the toolbar, then download or delete saved meetings from the same popup.

A Groktopus product. Capture first: audio and contextual evidence, not a transcription or meeting-management suite. Zglo is the intended first-party destination, with an open, documented artifact boundary for other consumers.

## Try the extension locally

1. Use Node.js 22 or newer. Run `npm ci --ignore-scripts` and `npm run build` from the checkout.
2. In desktop Chrome, open `chrome://extensions`, turn on Developer mode, and load the `dist` folder as an unpacked extension. Pin CTTL to the toolbar.
3. On the meeting tab, open CTTL and select **Start recording**. The toolbar shows **REC** while recording. Return to the popup to stop or open **Recordings**.

Recordings stay in this Chrome profile. **Download meeting** saves a ZIP with `audio.webm` and `meeting.yaml`. Tab audio is captured as heard from the page. Direct microphone input is unavailable. On Google Meet, the optional caption adapter attempts to capture displayed captions when enabled. Caption markup can change, and live Meet compatibility still needs qualification. Make sure you have permission to record before starting. Download anything you want to keep before removing the extension or clearing the profile.

Run `npm test` for build and package checks. The [architecture guide](docs/README.md) links the first-release plan and qualification status. Contributors and agents must follow [AGENTS.md](AGENTS.md).
