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
6. What exact vendor-neutral package/transport contract can Zglo and other consumers implement?
7. What participant notice/consent and permission model must accompany automatic capture?

Resolve these through documentation-first changes; this list is not permission to start implementing.

## Capability-specific fitness scenarios

The maintainer owns approval; the implementation contributor supplies evidence; an independent reviewer checks the resulting artifacts. These are planned gates, not passing results or permission to implement. Each report must name provider/UI version or observation date, Chrome version, mechanism, enabled categories, fixtures/live scope, residual limitations and whether the privacy gate was demonstrated.

| Priority | Stimulus / scenario | Required observable outcome |
| --- | --- | --- |
| Must preserve | Meeting mute toggles or selected input changes while participant UI is delayed | No prohibited local samples encoded or persisted. Remote-only fallback is explicit; UI events are not used as proof of timely gating. |
| Must preserve | Audio enabled, captions available or lost mid-meeting | Audio remains independent; caption loss creates a coverage gap without claiming the audio stopped. |
| Must preserve | Hostile page sends oversized, malformed, duplicate or wrong-session events | Runtime validation and bounds reject safely; no privileged commands or sensitive payload logging; explicit loss reporting where appropriate. |
| Differentiating | Captions revise text/speaker, arrive late or overlap | Revision history and timing uncertainty preserved; no duplicate final utterance claim or forced speaker identity. |
| Differentiating | Roster virtualizes, names duplicate, participant rejoins or camera icon disappears | Unknown/partial state retained; no invented join/leave or off-state. Identity reconciliation remains source-qualified. |
| Differentiating | Repeated unmute observations with no matching caption | Only observations captured. No "wanted to speak", "crowded out" or performance conclusion generated. |
| Must preserve | Generic fallback is requested without valid invocation | Actual activation-required state and prompt; no unsupported automatic start or silent microphone substitution. |
| Enabling | Recognized platform uses validated automatic policy, or prompts instead | Detection and authorization distinct; indicator accurately reflects actual start; decline/stop prevents restart for the defined user-controlled scope. |
| Must preserve | User disables chat/direct-message/visual category | No content from that category collected or persisted; authorization cannot be broadened by a page message. |
| Enabling | Snapshot action races with tab switch or navigation | Capture only verified intended target or fail visibly; do not store unrelated tab pixels. |
| Enabling | Worker suspends, clock resets or bridge reconnects | Stable session/producer IDs, committed recovery and explicit discontinuities; downstream can deduplicate without inventing continuity. |

Additional design gates: define per-category policy defaults, duration/size budgets and deletion semantics; choose clock mapping and bridge transport; test page mutation and provider changes; select supported versions. Local privacy failures disable local audio immediately; other drift invalidates only affected capabilities unless shared capture integrity is lost.

## Evidence review for this documentation revision

The capability catalogue separates official API facts from an observed provider-specific mechanism and proposed integration. No CTTL executable, runtime test, privacy conformance or complete provider support matrix exists. Mermaid render/link review is documentation evidence only. Implementation language is selected in ADR 008; toolchain, downstream language and framework remain open.
