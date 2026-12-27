# Zglo first-party integration and open consumer boundary

Status: proposed mapping, no implemented transport. Reviewed 2026-11-13 UTC.

The owner selected Zglo as CTTL's primary first-party destination and requires CTTL to work well with other platforms. CTTL remains a capture component; downstream interpretation is not pulled into the extension. TypeScript is selected only for the extension, not a shared-platform language requirement.

## Existing Zglo planning context

Read-only review found Zglo as a Linear team with discovery/backlog projects and proposed architecture. Its planning documents describe input adapters with `discover`, `inspect`, and `openRead` operations returning metadata and streams, plus declared format, seekability and access capabilities. They propose immutable source assets, import occurrences, ordered session parts and assembly manifests that map session samples to original source ranges. Original evidence, transcript revisions, speaker identities and time corrections remain distinct.

This is conceptual compatibility, not proof of a working ingestion API. No existing CTTL integration entry, implemented endpoint, browser-to-native transport, authentication mechanism or committed participant/caption-event schema was established by the review. Optional source-linked visual enrichment is planned, not automatically implemented.

## Candidate mapping

| CTTL evidence | Candidate Zglo interpretation | Must preserve / unresolved |
| --- | --- | --- |
| Session occurrence and manifest | Import occurrence plus source metadata | Stable IDs, requested/actual coverage, source clocks and absence reasons; do not confuse recurring room ID with recording. |
| Ordered audio segments and initialization | Immutable audio asset(s), ordered session parts and assembly manifest | Valid media assembly, original bytes/hashes, source-to-session timing and discontinuities. Import packaging/codec compatibility needs agreement. |
| Native caption revisions | Raw source evidence associated with the audio | Not a canonical transcript or verified speaker attribution. Zglo or another consumer can align a derived transcript while retaining the originals. |
| Participant/mute/camera/speaker cues | Source-qualified contextual event stream | Unknowns, observation scope, identities and confidence limits; no unsupported intent or engagement score. Schema support needs joint design. |
| Explicit snapshots and user bookmarks | Source-linked artifact/annotation | Original media/hash, capture time and uncertainty; no source-slide claim. |
| Consumer receipt | Import acknowledgement | Durable verified receipt, idempotency and safe retention cleanup; exact protocol unselected. |

## Portable contract requirements

- Publish a documented versioned package and synthetic conformance examples when separately approved for implementation. Media, context and integrity/coverage inventory must be readable independently of Zglo.
- Keep consumer transport separate from capture. File/package, local integration or network delivery are candidates, not selections. An explicit authorized destination and scope are required before transmitting meeting data.
- No Zglo account, internal database ID or network service is required to capture/recover locally. A disabled or offline consumer cannot invalidate committed capture.
- Negotiate capabilities/schema versions explicitly. Reject unsupported versions or expose partial support; do not silently discard revisions, captions or uncertainty.
- Preserve duplicate-import identity without claiming that matching room URLs mean the same occurrence. Consumer processing must not mutate original source evidence.
- Retention and deletion are explicit user policies. Transfer-start is not receipt, and acknowledgement alone is not permission to delete.
- Demonstrate a Zglo adapter and an independent reader against the same synthetic package. Keep consumer-specific extensions namespaced and optional.

## Next decisions, not implementation authorization

For v0.0.1, [ADR 010](../adr/010-scope-the-local-first-release.md) proposes an explicit local download with playable audio and a YAML sidecar as the first handoff. The Zglo transport and import acknowledgement remain open.

Agree on the minimal package schema and media assembly requirements; decide how input `openRead` represents multiple audio parts and companion events; select an initial transport and access/receipt model; define version compatibility and data retention. Confirm which Zglo capabilities actually exist before writing an integration. CTTL need not implement transcription or inference to fulfill its side of the boundary.

Open-source intent concerns interoperability and future distribution. It does not change the repository's current private visibility, license or sharing settings.

## Sources

- [Zglo Architecture Decisions and Open Questions](https://linear.app/groktopus/document/zglo-architecture-decisions-and-open-questions-f528eed3cf3f)
- [Zglo Requirements and UX Scenarios](https://linear.app/groktopus/document/zglo-requirements-and-ux-scenarios-0f72fb1a57fb)
- [Zglo Product Vision](https://linear.app/groktopus/document/zglo-product-vision-3e54563b9e02)
- [Zglo Initial Technology Roadmap](https://linear.app/groktopus/document/zglo-initial-technology-roadmap-b17d7ef99de2)
- [ZGLO-6: MVP gates](https://linear.app/groktopus/issue/ZGLO-6/define-mvp-gates-and-dependency-based-technology-roadmap)

These private project references describe plans, not a shipped API. No Linear artifacts were changed by this review.
