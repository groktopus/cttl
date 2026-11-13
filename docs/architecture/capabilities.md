# Capture capability catalogue

Status: evidence-informed proposal, not implemented support. Reviewed 2026-11-13 UTC (owner discussion November 12 America/New_York).

Audience: maintainers choosing what to build and how to prove it. This catalogue starts with browser mechanisms, then maps them into CTTL responsibilities. API existence is not a claim that CTTL implements a capability or that a provider permits every use.

## Evidence classes

- **Documented API:** supported browser/web mechanism, subject to permissions, activation and version.
- **Observed mechanism:** bounded read-only inspection showed a platform-specific approach; not a CTTL implementation, live conformance result or assurance about all platforms.
- **Adapter-dependent:** provider-rendered or page-level evidence whose availability and semantics must be demonstrated per platform.
- **Proposed:** a CTTL design choice or future validation requirement.

Sources below were checked against current documentation. Revalidate against the supported Chrome version before implementation. No live participant capture was performed for this catalogue. Do not commit proprietary source, credentials or private meeting samples.

## Capability-to-architecture map

| Capability / user value | Available mechanism and evidence | Boundaries and failure modes | CTTL incorporation / release gate |
| --- | --- | --- | --- |
| Generic tab audio, including unknown webinar providers | Documented `chrome.tabCapture`, typically coordinator stream ID to offscreen recorder [1, 2] | Requires user invocation; automatic policy cannot create activation. Stream acquisition can fail. Mixed audio has no identity guarantee. Tab capture can suppress local playback unless restored deliberately. | Generic adapter; prompt when activation is needed; health/gap events; test playback, permission denial and no duplicate capture. |
| Recognized-platform media capture | Observed Google Meet-specific page instrumentation of `RTCPeerConnection`, `addTrack` and `replaceTrack`; standard WebRTC supplies the primitives [3, 4] | Not a generic Chrome meeting API. Hooks can be installed too late, bypassed or changed; page navigation destroys context. A sender/clone is not proof of effective mute. | Platform adapter declares its actual source and activation requirements. Page-world capture/transport remains proposed; prove lifecycle, media access and privacy before enabling. No support claim for Zoom or Teams follows from this observation. |
| Automatic detection and capture prompt | Content scripts, page evidence, extension UI [3, 5] | Audible tab is not joined meeting. Observed provider-specific mechanism supports either auto-start policy or prompt; that does not prove equivalent behavior elsewhere. A page prompt click is not automatically the invocation required by `tabCapture`. | Detect → assess → apply explicit policy → start permitted path or show actionable prompt. Never silently escalate capture category or microphone permissions. |
| Platform captions and labels | Adapter observes rendered caption nodes, e.g. `MutationObserver` [3, 6] | No universal caption API; Chrome Live Caption UI is not a generic extension feed. Captions may be off, revised, delayed, incomplete or wrong. Enabling them changes platform state and must be an explicit user setting/action. | Capture caption revisions and source labels alongside audio, never instead of audio. Preserve observed time vs provider time and uncertainty for downstream alignment. |
| Meeting chat, links and attachment references | Adapter observes loaded meeting UI [3, 6] | Virtualization/pagination hide history; direct messages differ from meeting-wide chat; labels may be ambiguous. Links can contain credentials. | Separate content-category opt-in, meeting-wide scope by default; direct messages excluded unless specifically enabled. Capture sanitized references, do not automatically visit links or download attachments. |
| Participant join/leave observations | Provider roster, stable exposed IDs, page events [3] | Disappearance from a tile is not proof of leaving; panes can be hidden or virtualized. Rejoins, duplicate names and aliases occur. | Session-scoped participant observations, source IDs only when legitimate, explicit initial snapshots and coverage gaps; never claim a complete attendance roll without evidence. |
| Mute/unmute and camera on/off observations | Provider UI state or validated page signaling [3, 4] | No universal remote-participant state API. Hidden/missing icon is unknown, not off. Camera off is not inattention. Browser playback mute and track starvation do not establish meeting mute. | Per-participant transitions with source and uncertainty. This observational stream must not drive the local privacy gate; delayed UI evidence is inadequate for that invariant. |
| Active speaker, presenter and raised hand | Provider UI/signaling [3] | Tile highlight is a cue, not a verified utterance identity; presentation state can be partial. Hand raise/unraise availability varies. | Optional adapter capabilities; preserve observations, do not infer psychological intent or meeting outcomes. |
| Slide / whiteboard moment | `tabs.captureVisibleTab` for the visible active tab under applicable permissions, or a frame from an authorized tab-video stream [1, 5] | Not source slides or editable board; screenshot can include chat/notifications. `captureVisibleTab` is not arbitrary hidden-tab capture. Continuous video costs more storage and needs separate scope. | Explicit snapshot category/action, target identity recheck and content boundary. Change-triggered/periodic frames remain a later proposal with resource and privacy validation. |
| User bookmark, note or selected content | Commands, context menus, side panel [7–9] | Shortcut may conflict; side panel opening also has activation constraints. Unrelated tab content must not attach accidentally. | Explicit timestamped annotation linked to active capture; optional selected text/link only on user action. No automatic browsing-history collection. |
| Session and capture health | Tabs/navigation events, track/recorder events and commit acknowledgements [1, 5, 10] | Audible/silent does not mean joined/ended. Service worker can suspend. Network metadata is not media content. | Record disconnect, navigation, gaps, adapter transitions, silence observations and persistence failures; distinguish planned end from partial/incomplete capture. |
| WebRTC quality diagnostics | `RTCPeerConnection.getStats()` if a proven adapter has the actual connection [4] | Not a global extension API. `webRequest` does not expose established WebSocket messages or WebRTC media [11]. Debugger-level privileges are not a default capture strategy. | Later bounded diagnostic capability, minimal metrics only, not broad network surveillance. |

## What the evidence supports now

Browser APIs support the generic mechanisms above. Read-only inspection of a Google Meet-specific capture mechanism demonstrates that page WebRTC interception and auto-start/prompt policy are plausible, distinct from generic `tabCapture`. It does **not** establish a selected implementation, platform stability, permission bypass, effective mute safety or a transferable connection-to-person mapping. CTTL's implementation support matrix is currently empty.

## Product purpose and scope

The owner wants audio preserved even when native captions are available. Audio enables an independent higher-quality transcript downstream; timestamped captions can supply speaker-attribution evidence. CTTL captures both sources; it does not align transcripts, diarize or declare who said what.

Participation signals serve a humane use: a facilitator might notice repeated observed unmute intervals without matched speech and gently ask whether someone wanted to contribute. Such a pattern is a **downstream hypothesis**, not a captured fact or proof that someone was crowded out. No attention, performance or engagement scoring belongs in CTTL. The capture layer preserves honest observations and known coverage, not judgments about people.

## Proposed delivery order

1. Establish audio capture, local-microphone privacy and durable session/health evidence before claiming reliable capture.
2. Add captions with revisions, meeting-wide chat/links, and manual bookmarks as independent capabilities. None may substitute for missing audio or imply full meeting coverage.
3. Add verified participant, mute/camera, hand-raise and presenter transitions plus explicit snapshots per provider.
4. Evaluate continuous visual capture and WebRTC diagnostics only after separate resource/privacy review.

Every step remains documentation-first. Gate each capability separately; failure of optional context must not stop safe audio, while failure of the local privacy invariant must stop local audio immediately.

## Primary references

1. [Chrome tabCapture](https://developer.chrome.com/docs/extensions/reference/api/tabCapture)
2. [Offscreen documents](https://developer.chrome.com/docs/extensions/reference/api/offscreen)
3. [Content scripts, isolated worlds and MAIN-world injection](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts), [scripting API](https://developer.chrome.com/docs/extensions/reference/api/scripting)
4. [WebRTC specification](https://www.w3.org/TR/webrtc/), [getStats](https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/getStats)
5. [Tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs)
6. [MutationObserver](https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver)
7. [Commands](https://developer.chrome.com/docs/extensions/reference/api/commands)
8. [Context menus](https://developer.chrome.com/docs/extensions/reference/api/contextMenus)
9. [Side panel](https://developer.chrome.com/docs/extensions/reference/api/sidePanel)
10. [MediaStreamTrack enabled](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/enabled), [muted](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/muted), [MediaRecorder](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder)
11. [webRequest limits](https://developer.chrome.com/docs/extensions/reference/api/webRequest)
