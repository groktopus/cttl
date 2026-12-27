# Architecture guide

This documentation establishes CTTL's capture-focused design conversation before implementation. The product requirements below come from Magnus's November 11–12, 2026 direction (America/New_York). Technical decomposition and untested mechanisms remain **proposals** until reviewed, accepted and merged.

## Read in this order

1. [arc42](architecture/arc42.md): requirements, constraints, structure, runtime behavior, quality, and risks.
2. [C4](architecture/c4.md): context, container, and component views of the proposed system.
3. [ADR index and lifecycle](adr/README.md): why decisions are proposed, their alternatives, approval, and evidence.
4. [Capture contract](architecture/capture-contract.md): candidate interface and provenance rules, not an implemented schema.
5. [Capability catalogue](architecture/capabilities.md): documented browser mechanisms, adapter-specific evidence, limits and incorporation plan.
6. [Integration boundary](architecture/integration-boundary.md): Zglo first-party mapping and vendor-neutral handoff.
7. [Validation and open decisions](architecture/validation.md): evidence required before implementation and release claims.

[First-release popup design](design/first-release-popup.md) describes the proposed recording, download and library flows for review.

[SLC v0.0.1 build and release plan](releases/v0.0.1.md) sequences the browser proof, implementation and private qualification. [ADR 010](adr/010-scope-the-local-first-release.md) records the proposed first-release architecture.

See [the contributor guide](../CONTRIBUTING.md) for local development and the [public release checklist](releases/public-readiness.md) for source and package readiness.

## Documentation responsibilities

arc42 is the living architectural narrative. C4 shows structure and boundaries; diagrams are not deployment promises. ADRs preserve decision history. The capture contract and validation plan supplement those three, avoiding a second competing architecture.

Record the factory’s architecture review against the relevant PR or revision. Keep approval and implementation evidence separate. The current review and merge workflow is in [AGENTS.md](../AGENTS.md).

## References

- [arc42 template](https://arc42.org/overview)
- [C4 model](https://c4model.com/)
- [ADR community](https://adr.github.io/)
- [Chrome tabCapture](https://developer.chrome.com/docs/extensions/reference/api/tabCapture)
- [Chrome offscreen documents](https://developer.chrome.com/docs/extensions/reference/api/offscreen)
- [Chrome content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)
- [Extension storage](https://developer.chrome.com/docs/extensions/develop/concepts/storage-and-cookies)
- [Media Capture and Streams](https://www.w3.org/TR/mediacapture-streams/)
- [MediaStream Recording](https://www.w3.org/TR/mediastream-recording/)

Browser/API details must be revalidated against the target Chrome version before implementation.
