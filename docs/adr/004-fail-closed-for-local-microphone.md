# 004. Fail closed for local microphone privacy

Status: proposed. Date: 2026-11-11.

Decision authority: Magnus Hedemark. Approval evidence: pending explicit review of this documentation revision; not yet accepted.

## Context and owner requirements

Magnus requires the exact meeting input device and no recording of speech while muted in the meeting.

## Proposed decision

Treat local speech eligibility as a hard gate before encoding/persistence. Prefer a proven effective post-mute meeting path; do not presume a sender track is post-mute. On uncertainty, device change or adapter failure, close the gate and show remote-only capture until revalidated.

## Alternatives

An independently opened microphone, even the same device, bypasses meeting mute. DOM polling or deleting after capture cannot satisfy the invariant. Track cloning does not inherit later enabled-state changes.

## Consequences

Local audio may be unavailable. Privacy wins over complete transcripts. MediaStreamTrack.muted alone does not establish application mute, and hardware/host mute semantics require evidence.

## Open questions

The mechanism proving device identity and effective mute for each platform remains unselected.

## Planned confirmation

Inspect encoded/persisted outputs under all mute and device transitions in the validation plan; no privacy success is claimed yet.

## Implementation evidence

None. Documentation only; no implementation or test result is implied.
