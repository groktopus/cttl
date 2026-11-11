# 005. Journal audio and context locally

Status: proposed. Date: 2026-11-11.

Decision authority: Magnus Hedemark. Approval evidence: pending explicit review of this documentation revision; not yet accepted.

## Context and owner requirements

The owner favors chunked capture. Recoverability and ecosystem reuse require honest ordering and contextual provenance.

## Proposed decision

Propose an extension-owned IndexedDB journal of versioned manifests, ordered audio segments and context/health events. Acknowledge only committed writes; preserve initialization data, integrity and discontinuities.

## Alternatives

Memory-only capture loses the session on failure. A single end-of-meeting blob risks total loss. Mandatory remote streaming adds coupling and is not required by the owner.

## Consequences

Quota/eviction/profile deletion remain risks. Chunks are not automatically playable standalone. Persistence failure must be visible and completion cannot be fabricated.

## Open questions

Retention, storage protection, capacity, media format, chunk cadence and consumer acknowledgement protocol require approval.

## Planned confirmation

Demonstrate crash/restart recovery, valid assembly, quota failure handling, ordering and duplicate delivery integrity.

## Implementation evidence

None. Documentation only; no implementation or test result is implied.
