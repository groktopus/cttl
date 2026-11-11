# 003. Compose platform and tab adapters

Status: proposed. Date: 2026-11-11.

Decision authority: Magnus Hedemark. Approval evidence: pending explicit review of this documentation revision; not yet accepted.

## Context and owner requirements

The owner wants specialized meeting adapters and generic audio-tab fallback with quick controls and opt-in automatic capture.

## Proposed decision

Use capability-based adapters and a common lifecycle. Generic tab audio is the backstop, honoring user-invocation requirements; expose gaps and missing local audio. Autocapture only applies when browser permissions and verified meeting state permit.

## Alternatives

Generic-only loses context; platform-only misses webinars and breaks when providers change. Automatic tab capture without activation cannot be assumed.

## Consequences

Adapter maintenance and live contract checks are needed. Browser limits can interrupt automatic fallback. Generic audio may be mixed and cannot imply speaker identity.

## Open questions

Page-world stream transport, recorder placement and supported platforms need approval before code.

## Planned confirmation

Test permission denial, required gestures, adapter loss, transitions, no duplicate capture and accurate health/gap reporting.

## Implementation evidence

None. Documentation only; no implementation or test result is implied.
