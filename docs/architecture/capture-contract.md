# Candidate capture contract

Status: proposed documentation, not an executable schema or compatibility promise.

The implemented downloads use narrower contracts for [v0.0.1](../releases/v0.0.1-package.md) and [v0.0.2](../releases/v0.0.2-package.md). The broader contract below describes future capabilities and evidence requirements.

## Session manifest

Use a versioned package with a unique capture/session occurrence ID, provider meeting ID when legitimately exposed, sanitized source URL, title with provenance, UTC start/end, monotonic timeline origin, adapter/version and capability report. Do not confuse a recurring room ID with a recording occurrence.

Record requested versus actual capture mode, permitted local-audio availability, completion state, known gaps, terminal reason and integrity inventory. Unknown data stays unknown; lack of an event is not proof of a participant's absence.

## Media records

For each track/segment: stable IDs, direction/source category (remote, local, mixed tab), codec/container and initialization information, sequence number, actual time range, byte length and integrity hash. Preserve continuity changes, device/track replacement and timing uncertainty. Chunk length is not a fixed guarantee; recorder scheduling can delay delivery.

Do not assume each blob is independently playable. Recovery and assembly must respect media initialization, segment boundaries and ordering. Acknowledgement means committed persistence, not merely receipt in memory.

## Context and health events

Capture exposed meeting title/ID, participant display names/roles and join/leave observations, source-to-participant mappings only when demonstrated, mute/device transitions and adapter/capture health. Each fact carries source category, observation time and confidence/limitations. Revisions append evidence rather than silently rewrite history.

Exclude authentication tokens, cookies, access-bearing URL query values and unrelated page contents. Chat text, captions, screen sharing and video are separate content categories, not implicitly authorized metadata. Device identifiers should be minimized or session-scoped wherever possible.

## Evidence event envelope (candidate, not a frozen schema)

Every event carries a stable event ID, session occurrence ID, capability and adapter/version, producer sequence and schema version. Keep these times distinct: local observed monotonic time, UTC correlation anchor, optional provider-reported time, optional mapped media interval, and mapping uncertainty. A caption received late must not be assigned its arrival time as its precise speech time. Preserve clock resets/reconnect anchors; no arbitrary tolerance is yet approved.

Source categories identify provider-reported, DOM-observed, browser-reported and user-supplied evidence. Reserve inferred/derived records for separately identified consumers; CTTL must not label inference as direct observation. Include provenance, coverage and limitations, not an uncalibrated numerical confidence presented as fact. Unknown is a value, not false.

| Record family | Candidate payload / semantics |
| --- | --- |
| Caption | Source segment ID where exposed; language; text; provider speaker label/ID; partial/final/revised state where exposed; revision relationship; provider and observed times. Without stable IDs, use a documented adapter-scoped correlation strategy and mark ambiguity. Preserve revisions, avoid duplicating them as independent utterances. |
| Participant snapshot/transition | Session-scoped identity with source reference, display name, observed presence/join/leave and previous/new state. Initial visibility is not join time; disappearance from a virtualized list is not a leave. |
| Participation state | Microphone/camera on/off/unknown, raised/lowered hand and presenter/speaker cue as separately supported fields, with observation source. Track interruption is not automatically application mute; no local privacy gate relies on these delayed events. |
| Chat | Observed message and sender reference, source time, thread/channel audience, revision/deletion evidence, sanitized links and attachment references. Do not infer unseen history or automatically fetch referenced resources. |
| Visual artifact | Explicit user action or separately enabled capture policy; target tab/session; actual capture time; dimensions/format/hash; source category and visible-content limitations. No original-deck claim. |
| User annotation | User-entered note/bookmark/selected content, explicit action and associated session/media time. |
| Coverage/health | Capability active/disabled/unavailable/degraded/unknown, interval and reason, source reconnect/reset, gap, recorder stop, persistence failure or resource limit. |

Audio media records remain primary independent inputs. Native captions and active-speaker observations may help a downstream consumer align and attribute its own transcript; CTTL does not merge them into an asserted transcript. Preserve overlaps and ambiguous names rather than inventing a one-to-one mapping. "No speech detected" is a derived observation requiring its own model/source and coverage; it is not produced by absence of a caption or mute icon.

## Admission, ordering and recovery

Content category policy is checked before collection/bridge/persistence, not retroactively. Bound message type, size, rate and session association at the extension boundary. Do not log rejected raw payloads or access-bearing URLs. Untrusted page messages cannot select file destinations, invoke extension commands or gain privileged API access.

Producer sequence plus event ID supports idempotent commits and downstream deduplication. Cross-source arrival order is not causality. Use append-only corrections rather than rewriting the observation history, and emit explicit discontinuities for lost or rate-limited observations. Atomic commit/acknowledgement is per defined journal unit; the precise transaction and backpressure mechanism remain a design gate. On optional-context overload, degrade that capability visibly while maintaining safe audio if possible; audio persistence failure must not masquerade as successful capture.

## Handoff boundary

Zglo is the first-party consumer; the same documented contract must support other consumers. See [integration boundary](integration-boundary.md). A future consumer can request a versioned package with stable IDs and integrity verification. Resumption, duplicate retrieval and acknowledgement must be safe; retention cleanup must not confuse retrieval started with complete verified receipt. Transport, authentication, consumer identity, storage protection, retention and deletion UX require ADR approval. No automatic remote destination is implied.
