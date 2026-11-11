# Candidate capture contract

Status: proposed documentation, not an executable schema or compatibility promise.

## Session manifest

Use a versioned package with a unique capture/session occurrence ID, provider meeting ID when legitimately exposed, sanitized source URL, title with provenance, UTC start/end, monotonic timeline origin, adapter/version and capability report. Do not confuse a recurring room ID with a recording occurrence.

Record requested versus actual capture mode, permitted local-audio availability, completion state, known gaps, terminal reason and integrity inventory. Unknown data stays unknown; lack of an event is not proof of a participant's absence.

## Media records

For each track/segment: stable IDs, direction/source category (remote, local, mixed tab), codec/container and initialization information, sequence number, actual time range, byte length and integrity hash. Preserve continuity changes, device/track replacement and timing uncertainty. Chunk length is not a fixed guarantee; recorder scheduling can delay delivery.

Do not assume each blob is independently playable. Recovery and assembly must respect media initialization, segment boundaries and ordering. Acknowledgement means committed persistence, not merely receipt in memory.

## Context and health events

Capture exposed meeting title/ID, participant display names/roles and join/leave observations, source-to-participant mappings only when demonstrated, mute/device transitions and adapter/capture health. Each fact carries source category, observation time and confidence/limitations. Revisions append evidence rather than silently rewrite history.

Exclude authentication tokens, cookies, access-bearing URL query values and unrelated page contents. Chat text, captions, screen sharing and video are separate content categories, not implicitly authorized metadata. Device identifiers should be minimized or session-scoped wherever possible.

## Handoff boundary

A future consumer can request a versioned package with stable IDs and integrity verification. Resumption, duplicate retrieval and acknowledgement must be safe; retention cleanup must not confuse retrieval started with complete verified receipt. Transport, authentication, consumer identity, storage protection, retention and deletion UX require ADR approval. No automatic remote destination is implied.
