# Working on CTTL

## Architecture before design and code

Before designing or building anything, read [docs/README.md](docs/README.md), the [arc42 architecture](docs/architecture/arc42.md), the [C4 views](docs/architecture/c4.md), and all relevant [ADRs](docs/adr/README.md). Check their status, assumptions, unresolved questions, and approval evidence.

If a proposed change conflicts with the established architecture, first review and merge a separate architecture PR. Keep implementation out of that PR. Record decisions and unresolved choices in the architecture, and reference the accepted ADRs and merged documentation PR in implementation work.

Magnus sets product direction and authorizes scope changes through his requests. Within that scope, the software factory reviews and approves its own architecture and implementation PRs. Review the exact revision, record the decision and evidence, verify applicable checks, and merge under existing branch protections. The factory does not request routine PR approval. Repository visibility and other explicitly reserved decisions remain with Magnus.

Magnus Hedemark is the project decision authority. Preserve accepted decision history; supersede changed decisions with a linked ADR rather than erasing the original rationale. Keep arc42, C4, and ADRs consistent.

## Non-negotiable capture constraints

- Capture audio and source-qualified meeting context; do not grow a processing/transcription/export platform by default. Preserve audio alongside captions; speaker attribution and participation interpretation belong downstream.
- Zglo is the first-party destination, not an exclusive dependency. Keep the artifact boundary documented and vendor-neutral.
- TypeScript is approved for the extension only. Framework, toolchain and downstream-platform language remain unselected.
- Never record local speech while the meeting microphone is muted. Use the meeting's actual selected input path, not a separate default microphone. If device identity or effective mute behavior cannot be guaranteed, omit local audio and show that limitation.
- Enforce the mute gate before encoding or persistence. Recording first and deleting later is not acceptable.
- Respect Chrome permissions and required user gestures. An automatic-capture preference cannot bypass browser restrictions.
- Treat page data and bridge messages as untrusted. Minimize metadata and never collect authentication tokens, cookies, or unrelated browsing data.
- Preserve gaps, provenance, and uncertainty; never label partial capture as complete.
- Do not add credentials, private meeting samples, or proprietary extension source.

## Licensing and release

CTTL is licensed under [MIT](LICENSE). Preserve [third-party notices](THIRD_PARTY_NOTICES.md) and follow the [public release checklist](docs/releases/public-readiness.md). Only Magnus can authorize changing repository visibility or publishing a release.

## Evidence and review

Document decisions separately from hypotheses and measured results. Contract fixtures and test plans are not proof that live meeting platforms work. Keep architecture PRs documentation-only.
