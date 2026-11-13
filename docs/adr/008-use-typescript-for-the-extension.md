# 008. Use TypeScript for the extension

Status: accepted for language selection only. Date: 2026-11-13 UTC (November 12 America/New_York).

Decision authority: Magnus Hedemark. Approval evidence: Magnus explicitly approved TypeScript for the CTTL extension in the November 12 project discussion after it was recommended. This acceptance is limited to the language choice, not all technical proposals in this revision. This document must be merged before implementation; no code is authorized by this record.

## Context

The extension has browser API boundaries, platform adapters and evolving structured evidence. A shared typed language can make those boundaries easier to maintain while remaining compatible with the Chrome extension environment.

## Decision

Use TypeScript for CTTL's extension code, compiled to JavaScript for Chrome. This does not select a UI framework, bundler, package manager, test framework, build pipeline or downstream-platform language.

## Alternatives

Plain JavaScript avoids a compilation step but provides weaker static checking across adapters and contracts. Other languages targeting WebAssembly add complexity at browser/DOM integration boundaries without a demonstrated need for this capture scope.

## Consequences

A build/type-check step will be required when implementation is separately approved. Static types do not validate untrusted page messages or persisted data at runtime, and do not prove browser permissions, privacy or provider compatibility. Runtime validation remains mandatory.

## Open questions

Toolchain and schema-validation mechanism are unselected. No scaffold, dependencies or runtime files are added in this documentation change.

## Planned confirmation

Later implementation must type-check and exercise malformed/untrusted messages with runtime validation tests. Confirm no downstream language assumption leaks into the consumer contract.

## Implementation evidence

None. Architecture-only repository.
