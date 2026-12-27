# Third-party software in CTTL builds

CTTL's own code is licensed under MIT. The software listed below is distributed under its own license. Built extension packages carry the license texts in `licenses/`.

| Component | License | Corresponding source |
| --- | --- | --- |
| Mediabunny 1.66.8 | MPL-2.0 | [Mediabunny source](https://github.com/Vanilagy/mediabunny/tree/4a470008c6ec73c0ae614d7446e84374f78770ac) |
| Mediabunny MP3 encoder wrapper 1.66.8 | MPL-2.0 | [Wrapper source](https://github.com/Vanilagy/mediabunny/tree/4a470008c6ec73c0ae614d7446e84374f78770ac/packages/mp3-encoder) |
| LAME 3.100 encoder | LGPL-2.0-or-later | [LAME 3.100 source archive](https://sourceforge.net/projects/lame/files/lame/3.100/lame-3.100.tar.gz/download) · [LAME project](https://lame.sourceforge.io/) |
| Emscripten 4.0.21 runtime code in the MP3 worker | MIT or NCSA | [Emscripten source](https://github.com/emscripten-core/emscripten/tree/d6f42310010ddec0753a69bab01a4b33aae255b7) |
| noble-hashes 2.0.1 | MIT | [noble-hashes source](https://github.com/paulmillr/noble-hashes/tree/d30e0707258f4cf0d4fb5dd6062436f8c1e997eb) |

The MP3 worker includes the LAME encoder as WebAssembly. Its upstream build uses unmodified LAME 3.100 and Emscripten 4.0.21 with LAME's decoder disabled. The [pinned upstream build instructions](https://github.com/Vanilagy/mediabunny/blob/4a470008c6ec73c0ae614d7446e84374f78770ac/packages/mp3-encoder/README.md#building-and-development) identify the bridge source, build flags, and checksums. To try a modified LAME, rebuild the wrapper and worker with the upstream instructions, install the rebuilt wrapper in your local CTTL checkout in place of the npm package, and build and load your own unpacked CTTL extension.

Chrome supplies the video and audio codecs used for tab video recording, including H.264 and AAC where supported. CTTL packages the MP4 container code from Mediabunny.
