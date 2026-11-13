# 006. Preserve parallel meeting evidence

Status: proposed. Date: 2026-11-13 UTC.

Decision authority: Magnus Hedemark. Approval evidence: owner requested the capabilities on November 12 America/New_York; the technical design in this revision awaits explicit approval. Not implementation authorization.

## Context and owner requirements

Audio remains essential even with captions enabled. Native captions can offer speaker labels that downstream transcription lacks. Participants' observed join/leave, mute and camera transitions can help a facilitator notice opportunities to make room for someone. The owner explicitly distinguishes this from performance scoring. Capture must remain an input component, not expand into a meeting analytics platform.

## Proposed decision

Maintain independent, synchronized audio and context streams with a common session timeline. Preserve caption revisions, identities as observed, timing uncertainty and capability coverage. Context normalizers may validate structure and remove secrets; they must not infer a speaker, motive, attention level or exclusion. Preserve revisions append-only. Keep audio recording independent of whether captions are available.

Expose a versioned evidence package to a separately authorized consumer. Transcript alignment, inferred speaker attribution, interpretation and inclusive-facilitation prompts belong downstream. Capture uncertainty must survive handoff.

## Alternatives

Replacing audio with captions discards the better transcription input and is rejected by the owner requirement. Flattening observations into a final transcript destroys provenance. Building engagement scoring or a full analytics pipeline violates the capture-first boundary.

## Consequences

Larger storage/permission surface and clock alignment work. User-selectable content categories and retention limits are needed. Captions are useful evidence, not ground truth. Missing observed speech is not evidence that a person did not speak.

## Open questions

Exact event schema, identity reconciliation, provider clock mapping and retention budgets require review. No speech detection or caption alignment implementation is selected.

## Planned confirmation

Exercise caption corrections, duplicate display names, delayed observations, hidden rosters, reconnects, adapter drift and incomplete sources. Show that optional context failure preserves safe audio and produces coverage evidence rather than fabricated completeness.

## Implementation evidence

None. See [capabilities](../architecture/capabilities.md), [contract](../architecture/capture-contract.md) and [validation](../architecture/validation.md).
