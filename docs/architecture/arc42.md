# CTTL architecture (arc42)

Status: proposed baseline, documentation only. Date: 2026-11-11.

## 1. Introduction and goals

CTTL captures browser meeting audio and useful contextual metadata for consumers in a possible broader ecosystem. Its users attend browser-based meetings and webinars and want reliable capture without a meeting-management suite. Native desktop conferencing clients are outside this scope.

Owner requirements: specialized meeting-platform adapters, a generic tab-audio backstop, quick toolbar recording, optional automatic capture on recognized meeting platforms, chunked capture, and strict local-microphone privacy. Capture is the priority; transcription providers, processing pipelines, summaries, and export UX are deferred. The downstream platform is not yet selected.

Priority quality goals: privacy before completeness; honest capture status; recoverability of committed audio; replaceable platform adapters; contextual evidence without invented identities.

## 2. Constraints

Chrome's permission and activation rules apply even with automatic capture enabled. Generic `tabCapture` requires user invocation; fallback may therefore need a click and may contain a gap. A popup or suspendable service worker cannot be the sole owner of a long recording. Chrome 116+ supports service-worker stream-ID acquisition for recording in an offscreen document; the supported minimum Chrome version remains a decision.

No local audio may be persisted while muted in the meeting. A separate capture of the same physical microphone does not inherit meeting mute. If a trusted effective gate cannot be established, record remote/tab audio only and visibly report that the local voice is unavailable.

## 3. Context and scope

Users control recording in Chrome. Meeting pages expose media and varying amounts of contextual evidence. Chrome mediates access. CTTL records permitted media and context into a local recoverable journal; an explicitly authorized downstream consumer may retrieve a capture package through a future agreed interface. See [C4](c4.md).

External dependencies: browser APIs and independently changing meeting-platform behavior. No dependency on a particular transcription vendor. Ordinary page audio can contain mixed voices and other sounds; do not imply isolated speaker tracks or verified speaker identity.

## 4. Solution strategy

Propose capability-based adapters plus generic tab capture, coordinated under a common session lifecycle. Isolate capture from processing. Prefer platform media paths only where their behavior can be verified. Preserve raw provenance and omissions rather than silently infer facts. Use chunked recording with committed acknowledgements and explicit resource limits. Technical alternatives and approval gates are in [ADRs](../adr/README.md).

## 5. Building block view

- Toolbar/settings: quick record/stop, opt-in automatic policy, recording/health indicators, local-audio availability.
- Coordinator: session state, permissions, adapter selection, reconnects, fallback and gaps.
- Platform adapters: observe joined state, media capabilities, context and effective microphone/device changes.
- Generic tab adapter: supported tab media with required user activation; no promise of local microphone audio.
- Capture runtime: enforce privacy gate, encode allowed audio, timestamp segments, flush ordered chunks.
- Durable journal: audio, manifest and events; acknowledge only committed writes.
- Consumer boundary: eventual authorized retrieval/acknowledgement, without prescribing processing.

These are responsibilities, not a chosen framework, package layout, or working implementation.

## 6. Runtime view

**Manual generic capture:** user invokes toolbar recording → permission/activation checks → capture starts → local journal commits chunks → status reflects actual coverage → stop flushes/finalizes → package remains available under retention policy.

**Recognized meeting:** opt-in policy and verified joined state → adapter assesses capabilities → permitted capture begins with visible indicator; otherwise prompt for user-activated tab capture. A noisy lobby is not proof of joining a meeting.

**Mute/device change:** close local gate before unsafe audio can be encoded → emit state/discontinuity evidence → resume local path only after actual meeting input and effective mute behavior are verified. Remote capture may continue. Never infer unmute from silence ending.

**Adapter failure:** close local gate, report degradation, try permitted fallback without duplicate streams; request activation where required. Record any gap and transition. Never pretend fallback was seamless.

**Crash/navigation/quota failure:** recover committed chunks and label incomplete sessions. Uncommitted buffers can be lost. On failed persistence, show a blocking/degraded condition rather than continuing to claim safe recording.

## 7. Deployment view

A proposed Manifest V3 extension runs in a Chrome profile. The service worker coordinates; an offscreen document can own generic recording. Platform-page integration may require a main-world hook and validated bridge, but the media transport and recording placement are unresolved. A page-owned MediaStream cannot simply be sent through extension runtime JSON messaging. Local journal ownership and explicit bridge transport must be settled before adapter implementation.

No servers, local daemons, containers, automatic uploads, or transcription deployments are selected here.

## 8. Cross-cutting concepts

Privacy: fail closed for local speech, minimize permissions, visible control, explicit user opt-in. Automatic capture is not consent from other participants; recording policy, participant notice and applicable consent obligations require product review.

Evidence: provider-reported, DOM-observed, user-supplied and inferred facts remain distinct. Sanitize URLs; exclude secrets. Normalize identities only with evidence. Context can change during a session.

Time/media: use UTC for correlation and a monotonic media timeline for ordering; retain drift/discontinuities. MediaRecorder chunks may depend on preceding headers/segments and are not guaranteed independently playable. Preserve codec/init information, order and integrity data.

Storage: extension-owned IndexedDB is a proposed journal, not an indestructible archive. Quota, eviction, uninstall and profile deletion remain risks. Define retention, capacity, recovery and consumer acknowledgements before shipping.

## 9. Architectural decisions

See [ADR index](../adr/README.md). All initial ADRs are proposed; owner requirements within them are identified separately from recommended mechanisms.

## 10. Quality requirements

- Privacy: test mute/device transitions and confirm no prohibited local speech enters encoded or persisted data.
- Reliability: demonstrate recovery through the last committed chunk; explicitly report later losses.
- Compatibility: fixture contracts plus authorized live-platform smoke checks detect drift.
- Integrity: verify ordered segments, hashes and timing, including retries and duplicates.
- Transparency: partial capture, unknown speakers and missing local audio remain visible.

Thresholds, target browsers and resource budgets are not yet approved. See [validation plan](validation.md).

## 11. Risks and technical debt

Highest risks: effective mute semantics differing by platform; stale UI indicators; undocumented media paths; unsupported automatic starts; page navigation loss; hostile page messages; mixed tab audio; resource pressure and recorder headers. Fixtures alone cannot prove a platform's current behavior. Open decisions must not be converted into code by assumption.

## 12. Glossary

**Adapter:** platform-specific capability/evidence provider. **Effective mute gate:** the point after which local speech cannot reach the meeting transmission path. **Capture session:** one recording occurrence with its own identity, not merely a reusable room URL. **Journal:** committed audio and context records. **Consumer:** separately authorized system using a capture package. **Contract fixture:** sanitized model of an observed platform interaction, not an authoritative replica.
