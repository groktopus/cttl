# 009. Prioritize Zglo with an open boundary

Status: proposed integration design. Date: 2026-11-13 UTC.

Decision authority: Magnus Hedemark. Approval evidence: owner explicitly designated Zglo as primary first-party destination while requiring open-source CTTL to work well with other platforms. Those product requirements are confirmed; the technical mapping/transport in this revision awaits approval.

## Context

CTTL is an input capture component. Zglo's retained planning documents propose pluggable inputs and immutable source evidence; they do not establish a working ingestion endpoint. An exclusive or hard-coded destination would undermine the owner's portability requirement.

## Proposed decision

Prioritize a first-party Zglo adapter against a documented, versioned, vendor-neutral capture package. Local capture and recovery must work without Zglo. Do not add a Zglo account, service, internal identifier or network availability requirement to capture. Other consumers receive the same media, timing, provenance, revisions and coverage semantics.

Treat package format, consumer transport/authentication, retention and acknowledgement as separate decisions. Reuse Zglo's conceptual input contract only after verifying compatible semantics. Preserve immutable audio and raw context; do not convert native captions into authoritative transcript revisions or silently identify speakers.

## Alternatives

An exclusive Zglo API is simpler initially but violates portability. A generic format that discards provenance would lose the reason for richer capture. Implementing a full processing platform in CTTL duplicates responsibility.

## Consequences

Contract and conformance work precede integration. A reference consumer and a second independent reader should demonstrate portability. Open-source design intent does not authorize changing repository visibility or choosing a license; this repository stays private under current instructions.

## Open questions

Exact package schema, initial transport, authorization, capability negotiation, import acknowledgement and compatibility policy remain unresolved. See [integration boundary](../architecture/integration-boundary.md).

## Planned confirmation

An authorized Zglo importer and an independent consumer can both validate/replay a synthetic package; duplicate import is idempotent and neither rewrites source evidence. An unavailable consumer does not break local capture. These tests are planned, not run.

## Implementation evidence

None. This supplements the still-proposed capture/processing separation in ADR 002. The owner's new destination choice supersedes its earlier destination-unknown context, not the capture-first principle.
