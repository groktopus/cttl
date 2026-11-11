# 001. Govern architecture before code

Status: proposed. Date: 2026-11-11.

Decision authority: Magnus Hedemark. Approval evidence: pending explicit review of this documentation revision; not yet accepted.

## Context and owner requirements

Magnus explicitly requires reading architecture before designing or building, and approved, merged architecture revisions before conflicting code.

## Proposed decision

Use arc42 for the living narrative, C4 for structural views and ADRs for decision history. Require an architecture-only PR for new or conflicting decisions; record explicit maintainer approval and merge before implementing.

## Alternatives

Code-first documentation creates retroactive rationales and is rejected by the owner requirement. A single unstructured design page loses decision history.

## Consequences

Additional review work is intentional. Bootstrap and later proposals do not authorize implementation; approval and merge are separate checks.

## Open questions

No runtime mechanism is selected. Repository-level enforcement/automation can be proposed later.

## Planned confirmation

Review future implementation PRs against accepted ADRs and their approving merged documentation revisions.

## Implementation evidence

None. Documentation only; no implementation or test result is implied.
