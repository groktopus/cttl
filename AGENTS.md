# Working on CTTL

## Architecture before design and code

Before designing or building anything, read [docs/README.md](docs/README.md), the [arc42 architecture](docs/architecture/arc42.md), the [C4 views](docs/architecture/c4.md), and all relevant [ADRs](docs/adr/README.md). Check their status, assumptions, unresolved questions, and approval evidence.

If a proposed change conflicts with the established architecture, stop implementation. First propose new or revised architectural documentation, obtain explicit maintainer approval, and merge that documentation. **Both approval and merge must happen before any conflicting code is written.** A draft PR, an agent's endorsement, or a merge without approval is not sufficient. Do not bundle conflicting implementation into the documentation PR or write it speculatively while awaiting approval.

For this bootstrap, there is no implementation authorization: documentation only. Proposed architecture is not an accepted implementation plan. Record unresolved choices rather than quietly settling them. Reference accepted ADRs and the approving merged documentation PR in subsequent implementation work.

Magnus Hedemark is the project decision authority. Preserve accepted decision history; supersede changed decisions with a linked ADR rather than erasing the original rationale. Keep arc42, C4, and ADRs consistent.

## Non-negotiable capture constraints

- Capture audio and source-qualified meeting context; do not grow a processing/transcription/export platform by default. Preserve audio alongside captions; speaker attribution and participation interpretation belong downstream.
- Zglo is the first-party destination, not an exclusive dependency. Keep the artifact boundary documented and vendor-neutral. The repository remains private unless separately authorized; open-source design intent does not authorize changing visibility or selecting a license.
- TypeScript is approved for the extension only. Framework, toolchain and downstream-platform language remain unselected.
- Never record local speech while the meeting microphone is muted. Use the meeting's actual selected input path, not a separate default microphone. If device identity or effective mute behavior cannot be guaranteed, omit local audio and show that limitation.
- Enforce the mute gate before encoding or persistence. Recording first and deleting later is not acceptable.
- Respect Chrome permissions and required user gestures. An automatic-capture preference cannot bypass browser restrictions.
- Treat page data and bridge messages as untrusted. Minimize metadata and never collect authentication tokens, cookies, or unrelated browsing data.
- Preserve gaps, provenance, and uncertainty; never label partial capture as complete.
- Keep this repository private. Do not add credentials, private meeting samples, or proprietary extension source.

## Evidence and review

Document decisions separately from hypotheses and measured results. Contract fixtures and test plans are not proof that live meeting platforms work. No application code, dependency scaffolding, runtime configuration, or deployment artifacts belong in the initial documentation change.
