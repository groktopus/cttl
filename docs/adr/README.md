# Architecture decision records

All bootstrap records are **proposed**, even where they restate owner requirements. Requirements are not evidence that a technical mechanism has been approved or works.

| Record | Decision | Status |
| --- | --- | --- |
| [001](001-govern-architecture-before-code.md) | Govern architecture before code | Proposed |
| [002](002-isolate-capture-from-processing.md) | Isolate capture from processing | Proposed |
| [003](003-compose-platform-and-tab-adapters.md) | Compose platform and tab adapters | Proposed |
| [004](004-fail-closed-for-local-microphone.md) | Fail closed for local microphone privacy | Proposed |
| [005](005-journal-audio-and-context-locally.md) | Journal audio and context locally | Proposed |

## Lifecycle and approval

Use `proposed → accepted | rejected`, then `deprecated` or `superseded` where appropriate. Magnus Hedemark is decision authority. Acceptance requires explicit approval of the named revision/PR, recorded with date and evidence, followed by merge before implementation. Do not self-approve an agent proposal or infer approval from silence. Record implementation/test evidence separately from decision approval.

Preserve accepted records. A changed decision normally gets the next sequential ADR and a reciprocal supersession link; keep the original rationale. Update arc42/C4 and this index in the same architecture change. Documentation corrections that do not change meaning should be clearly identified.

## New record template

Title; status; date; authority/approval evidence; context and owner requirements; proposed decision; alternatives; consequences; unresolved questions; planned validation; implementation evidence. Use stable sequential filenames. Links to implementation and checks are added only when they exist.
