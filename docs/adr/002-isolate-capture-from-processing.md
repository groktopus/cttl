# 002. Isolate capture from processing

Status: proposed. Date: 2026-11-11.

Decision authority: Magnus Hedemark. Approval evidence: pending explicit review of this documentation revision; not yet accepted.

## Context and owner requirements

Magnus narrowed this product to audio capture and meeting context, potentially an input component for another platform.

## Proposed decision

Keep capture, durable context and a versioned consumer boundary in CTTL. Defer transcription, summaries, processing and export workflows; do not select a downstream platform yet.

## Alternatives

Embedding multiple transcription backends now expands scope prematurely. Vendor-coupled capture reduces reuse.

## Consequences

A downstream consumer is required for processing. The project name is not a promise that transcription ships in this repository.

## Open questions

Exact ecosystem interface and handoff authorization remain open.

## Planned confirmation

Review module boundaries and dependencies later; capture must not require a transcription service.

## Implementation evidence

None. Documentation only; no implementation or test result is implied.

## Dated context update, 2026-11-13 UTC

The owner subsequently selected Zglo as first-party destination while requiring portability to other consumers. See [ADR 009](009-prioritize-zglo-with-an-open-boundary.md) for the new integration proposal. This preserves the original rationale and does not accept or implement the proposed capture/processing mechanism.
