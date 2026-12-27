# CTTL architecture (arc42)

Status: proposed baseline, documentation only. Updated: 2026-11-13 UTC. Extension language selection is accepted separately in ADR 008; all other technical proposals retain their recorded status.

## 1. Introduction and goals

CTTL captures browser meeting audio and useful contextual metadata for consumers in a possible broader ecosystem. Its users attend browser-based meetings and webinars and want reliable capture without a meeting-management suite. Native desktop conferencing clients are outside this scope.

Owner requirements: specialized meeting-platform adapters, a generic tab-audio backstop, quick toolbar recording, optional automatic capture on recognized meeting platforms, chunked capture, and strict local-microphone privacy. Capture is the priority; transcription providers, processing pipelines, summaries, and export UX are deferred. Zglo is the intended first-party destination; other platforms must be able to consume a documented vendor-neutral artifact boundary. Integration transport is not selected.

Expanded owner direction: preserve audio even when captions are running; collect separately enabled captions, chat, participation changes and user annotations as synchronized evidence. Native caption speaker labels can help a downstream consumer attribute a better audio-derived transcript. Observed unmute/participation patterns can support thoughtful human follow-up, not scoring or claims about intent.

Priority quality goals: privacy before completeness; honest capture status; recoverability of committed audio; replaceable platform adapters; contextual evidence without invented identities.

[ADR 011](../adr/011-select-tab-recording-mode-and-portable-download.md) proposes a preflight choice between audio only and audio plus rendered tab video, with a portable local download for each mode. The mode is fixed for the session. This expands the shipped audio-only capture path subject to the ADR's approval and qualification.

## 2. Constraints

Chrome's permission and activation rules apply even with automatic capture enabled. Detection, user policy, browser authorization and actual capture state are distinct. Generic `tabCapture` requires user invocation; fallback may therefore need a click and may contain a gap. A popup or suspendable service worker cannot be the sole owner of a long recording. Chrome 116+ supports service-worker stream-ID acquisition for recording in an offscreen document; the supported minimum Chrome version remains a decision.

A provider-specific page media path can have different activation requirements from generic tab capture; it must be proven independently. A Google Meet mechanism observed during read-only inspection is feasibility evidence only, not supported CTTL functionality. No universal meeting/caption/participant API exists. See the [capability catalogue](capabilities.md).

No local audio may be persisted while muted in the meeting. A separate capture of the same physical microphone does not inherit meeting mute. If a trusted effective gate cannot be established, record remote/tab audio only and visibly report that the local voice is unavailable.

## 3. Context and scope

Users control recording in Chrome. Meeting pages expose media and varying amounts of contextual evidence. Chrome mediates access. CTTL records permitted media and context into a local recoverable journal; an explicitly authorized downstream consumer may retrieve a capture package through a future agreed interface. See [C4](c4.md).

External dependencies: browser APIs and independently changing meeting-platform behavior. No dependency on a particular transcription vendor. Zglo is a first-party consumer, not a required online service for capture. See [integration boundary](integration-boundary.md). Ordinary page audio can contain mixed voices and other sounds; do not imply isolated speaker tracks or verified speaker identity.

## 4. Solution strategy

Propose capability-based adapters plus generic tab capture, coordinated under a common session lifecycle. Isolate capture from processing. Prefer platform media paths only where their behavior can be verified. Preserve raw provenance and omissions rather than silently infer facts. Use chunked recording with committed acknowledgements and explicit resource limits. Technical alternatives and approval gates are in [ADRs](../adr/README.md).

## 5. Building block view

- Toolbar/settings and optional side panel: quick record/stop, per-category permission policy, automatic/prompt policy, recording/health indicators, local-audio availability and manual bookmarks.
- Coordinator: session state, permissions, adapter selection, reconnects, fallback and gaps.
- Platform adapters: independently declare media, captions, chat, roster, speaker, mute/camera, raised-hand and presenter capabilities; distinguish unavailable, unknown and failed. Effective microphone/device assurance is a separate safety path, not a delayed participant-observation feed.
- Context normalizer: bound and validate untrusted events, sanitize sensitive fields, preserve raw meaning/revisions/coverage and map clocks without inferring people’s intent or final speaker identity.
- Visual capture: separately enabled explicit snapshots from authorized browser capture; not editable source documents or default continuous video.
- Generic tab adapter: supported tab media with required user activation; no promise of local microphone audio.
- Capture runtime: enforce privacy gate, encode allowed audio, timestamp segments, flush ordered chunks.
- Durable journal: audio, manifest and events; acknowledge only committed writes.
- Consumer boundary: eventual authorized retrieval/acknowledgement, without prescribing processing.

These are responsibilities, not a chosen framework, package layout, or working implementation. TypeScript is chosen for the extension only ([ADR 008](../adr/008-use-typescript-for-the-extension.md)); runtime validation still protects every untrusted boundary.

## 6. Runtime view

**Manual generic capture:** popup restores profile-local preferences → user reviews the selected mode and invokes recording → permission/activation checks → capture starts → local journal commits chunks → status reflects actual coverage → stop flushes/finalizes → package remains available under retention policy. See [ADR 014](../adr/014-remember-recording-preferences.md).

**Recognized meeting:** opt-in policy and verified joined state → adapter assesses capabilities → permitted capture begins with visible indicator; otherwise prompt for user-activated tab capture. A noisy lobby is not proof of joining a meeting.

**Parallel context:** approved categories and adapter capabilities → timestamped observations → bounded validation/sanitization → local commit with coverage. Captions accumulate revisions while audio continues; neither rewrites the other. Loss of optional context emits a gap and does not disable otherwise safe audio. A roster snapshot never backfills invented join times.

**Participation transition:** adapter observes a participant mute/camera/join/leave state → append source-qualified event and timing uncertainty. Missing evidence becomes unknown. Correlation with speech and any facilitator invitation is downstream work; no conclusion about intent is stored as an observation.

**Mute/device change:** close local gate before unsafe audio can be encoded → emit state/discontinuity evidence → resume local path only after actual meeting input and effective mute behavior are verified. Remote capture may continue. Never infer unmute from silence ending.

**Adapter failure:** close local gate, report degradation, try permitted fallback without duplicate streams; request activation where required. Record any gap and transition. Never pretend fallback was seamless.

**Crash/navigation/quota failure:** recover committed chunks and label incomplete sessions. Uncommitted buffers can be lost. On failed persistence, show a blocking/degraded condition rather than continuing to claim safe recording.

## 7. Deployment view

[ADR 013](../adr/013-keep-user-initiated-downloads.md) retains the user-initiated Chrome download for the local folder handoff. The extension prepares the portable package and Chrome handles saving it.

A proposed Manifest V3 extension runs in a Chrome profile. The service worker coordinates; an offscreen document can own generic recording. Platform-page integration may require a main-world hook and validated bridge, but the media transport and recording placement are unresolved. A page-owned MediaStream cannot simply be sent through extension runtime JSON messaging. Candidate designs include recording inside a page-owned runtime and bridging bounded encoded chunks, or a separately demonstrated media transport into an extension recorder; neither is selected yet. The page can tamper with MAIN-world code. Origin checks or a bridge token alone do not make page evidence authoritative; enforce session binding, allowlisted message types, sizes/rates and zero privileged command surface. Local journal ownership and explicit bridge transport must be settled before adapter implementation.

No servers, local daemons, containers, automatic uploads, or transcription deployments are selected here. Zglo integration needs a separately verified ingestion contract; a backlog architecture document is not a working API.

## 8. Cross-cutting concepts

Privacy: fail closed for local speech, minimize permissions, visible control, explicit user opt-in. Automatic capture is not consent from other participants; recording policy, participant notice and applicable consent obligations require product review.

Evidence: provider-reported, DOM-observed, user-supplied and inferred facts remain distinct. Sanitize URLs; exclude secrets. Normalize identities only with evidence. Context can change during a session. A participant transition is a provider observation, not an intent or engagement measurement. Native captions may be inaccurate but still supply useful source-qualified speaker cues. Never silently identify participants from a display name alone. Keep content collection categories explicit: captions, meeting-wide chat, direct messages, visual artifacts and annotations are not automatically enabled just because audio is on.

Time/media: use UTC for correlation and a monotonic media timeline for ordering; retain drift/discontinuities. MediaRecorder chunks may depend on preceding headers/segments and are not guaranteed independently playable. Preserve codec/init information, order and integrity data.

Storage: extension-owned IndexedDB is a proposed journal, not an indestructible archive. Quota, eviction, uninstall and profile deletion remain risks. Define retention, capacity, recovery and consumer acknowledgements before shipping.

## 9. Architectural decisions

See [ADR index](../adr/README.md). ADRs 001–007 and 009 retain their individual proposal status. ADR 008 accepts the extension’s TypeScript language choice. [ADR 010](../adr/010-scope-the-local-first-release.md) accepts a scoped v0.0.1 path through these building blocks and records the approval evidence.

## 10. Quality requirements

- Privacy: test mute/device transitions and confirm no prohibited local speech enters encoded or persisted data.
- Reliability: demonstrate recovery through the last committed chunk; explicitly report later losses.
- Compatibility: fixture contracts plus authorized live-platform smoke checks detect drift.
- Integrity: verify ordered segments, hashes and timing, including retries and duplicates.
- Transparency: partial capture, unknown speakers and missing local audio remain visible.
- Evidence fidelity: delayed/revised captions, virtualized rosters and state changes preserve provenance and uncertainty; no fabricated join/leave, speaker or intent claims.
- Scope control: tests demonstrate that audio continues when captions disappear, and that unapproved content categories never enter the journal.
- Boundedness: adversarial page events cannot exhaust the journal or invoke privileged extension actions; explicit overflow/gap states replace silent data loss.

Thresholds, target browsers and resource budgets are not yet approved. See [validation plan](validation.md).

## 11. Risks and technical debt

Additional risks: identity collisions, delayed caption clocks, DOM virtualization, participant-state misinterpretation, screenshot leakage, overly broad permissions and accidental inference. Camera-off/on state is not evidence about attention.

Highest risks: effective mute semantics differing by platform; stale UI indicators; undocumented media paths; unsupported automatic starts; page navigation loss; hostile page messages; mixed tab audio; resource pressure and recorder headers. Fixtures alone cannot prove a platform's current behavior. Open decisions must not be converted into code by assumption.

## 12. Glossary

**Adapter:** platform-specific capability/evidence provider. **Effective mute gate:** the point after which local speech cannot reach the meeting transmission path. **Capture session:** one recording occurrence with its own identity, not merely a reusable room URL. **Journal:** committed audio and context records. **Consumer:** separately authorized system using a capture package. **Contract fixture:** sanitized model of an observed platform interaction, not an authoritative replica.

**Observation:** source-qualified evidence captured at a known time with explicit limitations. **Coverage interval:** period in which a capability was active, absent, degraded or unknown. **Caption revision:** an update to provider text, not an edited audio transcript.
