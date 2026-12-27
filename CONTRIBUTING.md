# Contributing to CTTL

Welcome! A clear bug report, a documentation correction, or a small improvement is a good first contribution. If you want a place to start, look for [good first issues](https://github.com/groktopus/cttl/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) or ask on an issue that interests you.

## Ask, report, or propose

- For a question, use the [help form](https://github.com/groktopus/cttl/issues/new?template=help.yml). Include what you tried and where you got stuck.
- For a bug, share the CTTL version or commit, Chrome and OS versions, recording mode, and steps to reproduce. A synthetic test page or a short description is enough to start. Keep meeting bundles, captions, private URLs, credentials, and identifying details out of public reports.
- For a feature, describe what you were trying to do and where CTTL got in the way. Discuss larger changes, new permissions, and changes to capture or storage in an issue before investing in implementation.
- For security or unintended capture, follow [private reporting](SECURITY.md).

## Build and test

Use Node.js 22 or newer, a shell with standard Unix utilities, and desktop Chrome. Windows contributors can use WSL for the build and open its output from desktop Chrome.

```sh
npm ci --ignore-scripts
npm test
```

`npm test` builds the extension into `dist/` and runs the automated tests. For a manual check, follow the [local install instructions](README.md#try-the-extension-locally). Reload the unpacked extension after rebuilding. Use a disposable Chrome profile for tests that stop Chrome, clear storage, or delete recordings.

The optional [browser smoke test](test/chrome-smoke.mjs) uses synthetic media and a synthetic Meet caption fixture. Set `CTTL_CHROME` to the Chrome executable and `CTTL_TEST_ROOT` to an empty scratch directory you can discard. With `ffmpeg`, `ffprobe`, and `unzip` on your path, run `node test/chrome-smoke.mjs` from the repo root after building.

## Find your way around

- `extension/` contains the manifest, popup markup and styles, and packaged icons.
- `src/` contains the popup, service worker, recorder, local journal, Meet caption adapter, and download code.
- `test/` contains package, video profile, and browser checks. [The architecture guide](docs/README.md) and [decision records](docs/adr/README.md) explain the capture constraints and the changes that need a design discussion.

## Open a pull request

1. Start a branch from `main`, using a fork if needed. Keep the change focused and link any related issue. Small fixes can go straight to a PR.
2. Describe the problem, what changed, and how you checked it. For a popup change, a screenshot from a clean test profile helps. For recording changes, include the browser and OS you tested and what the recording or export showed.
3. Use a clear commit summary such as `fix: keep the recording title after reopening the popup`. Include tests and docs when behavior changes. Mention significant AI assistance and describe what you verified.
4. Once the PR is open, keep review feedback in the thread and push follow-up commits to the same branch. A maintainer will review the change and check CI before merging.

By submitting a contribution, you agree to license it under the project's [MIT license](LICENSE) and confirm you have the right to submit it under those terms. Preserve third-party notices and disclose any new dependency or externally sourced asset. Everyone participating is expected to follow the [code of conduct](CODE_OF_CONDUCT.md).
