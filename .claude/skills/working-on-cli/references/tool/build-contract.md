# Build contract

A tool declares its build behavior as one `ToolBuildContract` per mode, never as a new sink class; the single `DiskSink` in `translate` reads it for both modes.

## Artifact symmetry

- The contract holds one `ArtifactContract` per kind; a kind's own need is an optional field of that union (`rewriteSkillName`, `mcpServersKey`, `hooksFile`), never a per-kind method such as `transformAgent`.
- A new tool behavior is a field on the contract, never a `tool` or `kind` branch in the sink.
- The live field list is `shared/domain/materialization/build-contract.ts`.

## Reuse

- Paths come from the profile's install path functions and the flat-path primitives in `shared/domain/materialization/flat-paths.ts`.
- Agent format, MCP and config merges come from the existing helpers in `domain/formats/`; add a parameter to one, never a parallel copy.
- A helper two tools' contracts share lives in `domain/marketplace-catalog.ts`, never inside one tool's folder.
- The MCP namespacing rule is in `plugin-sections.md`.
