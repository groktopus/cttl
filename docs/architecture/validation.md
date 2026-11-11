# Validation and unresolved choices

Status: planned evidence only. No tests have run and no platform compatibility is claimed.

## Before implementation

Approve and merge the applicable architecture and ADRs. Resolve recording placement and media transport, minimum Chrome version, supported platform/version scope, local privacy proof, permission/consent UX, journal limits and retention, and the downstream contract boundary. A proof-of-concept also requires an explicitly approved scope before code.

## Required capture evidence

- Local privacy: meeting UI mute, keyboard shortcuts, host mute, hardware mute, enabled/gated/replaced tracks, selected-device changes, unplug/reconnect, meeting reconnect and adapter crash. Verify encoded and persisted audio contains no local speech during prohibited intervals; define a measurable boundary, not a polling-delay allowance.
- Generic fallback: initial user gesture, denied permissions, adapter-to-tab transition, documented gap, no double recording, preserved remote playback and no local-mic playback loop.
- Durability: service-worker suspension, popup close, page navigation/crash, browser restart, quota/persistence errors, duplicate/out-of-order chunks, interrupted finalization and valid reassembly through the last commit.
- Context: recurring-room occurrence IDs, incomplete names, unknown participants, speaker-map ambiguity, sanitized URLs, schema/version drift and malicious bridge messages.
- Resource behavior: sustained multi-hour sessions, encoder/memory/storage pressure and latency, with explicit budgets to be approved rather than guessed.

## Adapter contract monitoring

Maintain synthetic or consented/sanitized fixtures for each supported platform contract: lifecycle, media discovery, device/mute semantics and context events. Fixtures must not contain private recordings or credentials. Complement them with periodic authorized live-platform smoke checks; fixtures alone cannot detect upstream drift. Determine cadence and ownership before release.

A failed privacy check disables local capture for that adapter. Other capabilities degrade explicitly. Update capability evidence and notify the user in-product; never quietly substitute an independent microphone.

## Open architectural questions

1. Which platform paths expose an effective post-mute source with reliable device identity?
2. Where can platform media be encoded and how can committed chunks cross a validated extension boundary?
3. What activation is required for each adapter, and how will automatic policy and fallback prompts interact?
4. Which codec/container and chunk cadence best support recovery without losing headers or timing?
5. What local retention, capacity, encryption and deletion guarantees are appropriate?
6. What exact consumer contract is shared with the parallel ecosystem project?
7. What participant notice/consent and permission model must accompany automatic capture?

Resolve these through documentation-first changes; this list is not permission to start implementing.
