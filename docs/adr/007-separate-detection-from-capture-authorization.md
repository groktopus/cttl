# 007. Separate detection from capture authorization

Status: proposed. Date: 2026-11-13 UTC.

Decision authority: Magnus Hedemark. Approval evidence: automatic recognized-meeting capture or a prompt and a generic backstop are owner requirements; this technical policy awaits explicit approval.

## Context

Generic tab capture requires extension invocation. A recognized-platform path can use page media mechanisms with different activation behavior. Read-only inspection demonstrates a Google Meet-specific WebRTC interception approach, not a universal meeting API or proven CTTL support. Applying generic tabCapture restrictions to every platform path is as incorrect as assuming every platform can auto-start.

## Proposed decision

Separate detection, capability assessment, user policy, browser authorization and actual capture state. Each adapter declares the mechanism and required activation, supported categories, privacy proof and evidence scope. Detection alone never grants capture permission. Automatic policy can start only an already-authorized, verified path; otherwise prompt. A page-level prompt is not presumed to satisfy tabCapture invocation. Use an actual extension invocation path when required.

Support page-level instrumentation as a candidate adapter mechanism, not a mandatory foundation. MAIN-world hooks and bridges are untrusted; no credentials or privileged extension capabilities may be exposed to the page. Decide transport/recorder placement through a bounded approved design before code.

Keep per-capability state. Losing captions or roster evidence must not needlessly interrupt safe audio. Losing local mute/device assurance disables local media before encoding; generic fallback cannot substitute a fresh independent microphone. Request activation and mark a gap if fallback cannot start immediately.

## Alternatives

A universal automatic tab recorder is unsupported. Generic-only capture forfeits rich context. A provider-only implementation cannot cover unknown webinars. An always-on default microphone violates ADR 004.

## Consequences

More explicit states and contract maintenance, but honest user experience. Auto-start availability varies by provider and version. A prompt can be a supported outcome rather than failure.

## Open questions

Minimum Chrome version, supported provider scope, transport and hook installation timing remain unresolved. No permission bypass or consent model is implied.

## Planned confirmation

Compare automatic and prompted starts, late injection, tab reload, multiple meetings, permissions denied, API activation failure, fallback gaps, user stop, and platform changes. Validate privacy separately from API feasibility.

## Implementation evidence

None. The [capability catalogue](../architecture/capabilities.md) records mechanism evidence and limits. This ADR supplements the still-proposed ADR 003; it does not retroactively accept it.
