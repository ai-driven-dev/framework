# CLI Architecture

Context shape, layers and process contract: the `working-on-cli` skill's [`references/architecture.md`](../../../../.claude/skills/working-on-cli/references/architecture.md).

## Dependencies

Inter-context edges are exactly `ALLOWED` in `cli/tests/architecture/allowed-edges.ts`, held by `cli/tests/architecture/kind-imports.arch.test.ts`.

## Decisions

| Decision | Why |
| --- | --- |
| The host record's shape lives in `host-registration/domain/`; the manifest stores it opaque | only host registration knows what the record means |
| Owned files are regenerated, co-owned files are merged | `MergeStrategy` in `cli/src/shared/domain/merge.ts` |
| The manifest reads v9, and v8 as v9 until its first save | no migration chain: [`decisions/manifest-reads-v9-and-splits-v8.md`](decisions/manifest-reads-v9-and-splits-v8.md) |
| A build leaves `{{TOOLS}}` unresolved on copilot, an install resolves it to `.github/` | a build is location-independent; only an install knows the tool directory it writes into |
| An install writes the plugin manifest the build synthesizes | `synthesizeManifest` is a per-tool member of the build contract, so a manifest never names a component or a field the files do not match |
| A tool that reads guidance only from AGENTS.md lists a plugin's rules there | one marked block, owned by `cli/src/contexts/tools/domain/formats/agents-rules-index.ts` |
| One hooks descriptor per tool, one merge engine, one host adapter per tool that delivers hooks (OpenCode and Kilo share `host-bridge.cjs`) | adapters in `cli/assets/hooks-runtime/`; adding a tool: [`01-tool.md`](../../../../.claude/skills/working-on-cli/actions/01-tool.md) |

## Machine claims lock

- Machine claims change under an inter-process manifest lock covering load, mutation and save.
- `plugin add` holds it while fetching, building and writing; a waiter fails after 30 seconds with a named busy-lock error.
- The lock is never stolen for age alone, so contention cannot silently lose a claim.

## Gotchas

- `git` exports `GIT_*` into every child; strip them before reading a repository.
