# 010. Scope the local first release

Status: proposed. Decision authority: Magnus Hedemark. Approval evidence: pending explicit approval and merge of the architecture revision. Implementation evidence: none.

## Context

For SLC v0.0.1, someone can record a meeting from Chrome's toolbar, see the recording state, stop, download the meeting, and return later to manage their saved recordings. The owner wants a generic path for unfamiliar sites and a way to add support for meeting providers, starting with Google Meet. Local use is the default. Remote services require an explicit opt-in. CTTL captures audio and contextual evidence for consumers such as Zglo.

## Proposed decision

- Use TypeScript and a Manifest V3 extension. The toolbar popup provides the current recording and local library. One active recording per profile is proposed. The service worker coordinates, an offscreen document owns the generic audio recorder, and an extension-owned IndexedDB journal holds committed audio and evidence. Start with current stable desktop Chrome as the qualification target and record exact tested versions and operating systems. Chrome 116 is the documented API floor for the proposed service-worker-to-offscreen path. Any advertised support floor needs separate qualification. [Chrome tab capture documentation](https://developer.chrome.com/docs/extensions/reference/api/tabCapture)
- Use the same user-invoked tab stream on unfamiliar sites and in recognized meetings. A bundled Google Meet adapter adds independently enabled captions through the context collector. Check whether this can work in an isolated content script. Anything requiring new page-world instrumentation or a page-media bridge comes back for design review. The adapter boundary declares capabilities and routes permitted observations through runtime validation, session binding and resource limits. Captions preserve source labels, revisions, timing uncertainty and gaps. This release proposes omitting direct microphone input everywhere and showing that limitation. Review any future local-input path against [ADR 004](004-fail-closed-for-local-microphone.md) before enabling it.
- The explicit download produces one ZIP with a playable audio file and a versioned YAML sidecar. Timing and coverage are present for every recording, including recoverable interrupted sessions. Enabled and available evidence is included with provenance. The recording library lists, downloads and explicitly deletes saved sessions. Downloads leave the local copy in place. The proposed retention default is user-managed, with a storage budget, visible usage and no automatic eviction by CTTL. Browser or profile data loss remains possible. Disable remote delivery for this release. Zglo can independently develop an importer against the package contract.

## Decisions and evidence still needed

The proposed approval scope starts with a browser proof of generic playback, local commit and playable recovery. Record the supporting ADRs and applicable approval, and obtain explicit authorization and a merge before any proof code. Before completing the product implementation, review the proof and record audio container and recovery method, chunk and write limits, storage budget, tab navigation behavior, permission and participant notice approach, exact qualification environments, and package schema. The popup design covers intended behavior and the release plan assigns the checks. Failed recovery, unclear capture status or a failed privacy check blocks shipment. If the Meet adapter cannot be qualified, Magnus decides whether to change the v0.0.1 scope and record the change.

[Popup design](../design/first-release-popup.md) · [SLC v0.0.1 build and release plan](../releases/v0.0.1.md)
