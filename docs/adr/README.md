# Architecture decision records

Bootstrap records 001–005 and technical proposals 006–007 and 009 remain **proposed**. ADR 008 records the owner’s explicit extension-language selection only; it does not accept the other proposals or authorize implementation. Requirements are not evidence that a technical mechanism works.

| Record | Decision | Status |
| --- | --- | --- |
| [001](001-govern-architecture-before-code.md) | Govern architecture before code | Proposed |
| [002](002-isolate-capture-from-processing.md) | Isolate capture from processing | Proposed |
| [003](003-compose-platform-and-tab-adapters.md) | Compose platform and tab adapters | Proposed |
| [004](004-fail-closed-for-local-microphone.md) | Fail closed for local microphone privacy | Proposed |
| [005](005-journal-audio-and-context-locally.md) | Journal audio and context locally | Proposed |
| [006](006-preserve-parallel-meeting-evidence.md) | Preserve parallel meeting evidence | Proposed |
| [007](007-separate-detection-from-capture-authorization.md) | Separate detection from capture authorization | Proposed |
| [008](008-use-typescript-for-the-extension.md) | Use TypeScript for the extension | Accepted: language selection only |
| [009](009-prioritize-zglo-with-an-open-boundary.md) | Prioritize Zglo with an open boundary | Proposed integration design |
| [010](010-scope-the-local-first-release.md) | Scope the local first release | Accepted for v0.0.1 scope and Chrome proof |
| [011](011-select-tab-recording-mode-and-portable-download.md) | Select a tab recording mode and download portable media | Accepted for scoped implementation |
| [012](012-save-recordings-to-a-local-folder.md) | Save recordings to a local folder automatically | Superseded by ADR 013 |
| [013](013-keep-user-initiated-downloads.md) | Keep user-initiated downloads | Accepted |
| [014](014-remember-recording-preferences.md) | Remember recording preferences across sessions | Accepted for scoped implementation |

## Lifecycle and approval

Use `proposed → accepted | rejected`, then `deprecated` or `superseded` where appropriate. Magnus Hedemark sets product direction. For authorized changes, the software factory reviews and approves the architecture revision, records the decision and evidence, and merges the architecture before implementation. Record implementation and test evidence separately from decision approval.

Preserve accepted records. A changed decision normally gets the next sequential ADR and a reciprocal supersession link; keep the original rationale. Update arc42/C4 and this index in the same architecture change. Documentation corrections that do not change meaning should be clearly identified.

## New record template

Title; status; date; authority/approval evidence; context and owner requirements; proposed decision; alternatives; consequences; unresolved questions; planned validation; implementation evidence. Use stable sequential filenames. Links to implementation and checks are added only when they exist.
