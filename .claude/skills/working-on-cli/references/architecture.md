# CLI architecture

Dependency graph, edges and decisions: [architecture.md](../../../../aidd_docs/memory/internal/cli/architecture.md). Tree and where to add a thing: [codebase-map.md](../../../../aidd_docs/memory/internal/cli/codebase-map.md). Gates to run: [testing.md](../../../../aidd_docs/memory/internal/cli/testing.md). Kinds, suffixes and folders: `cli/tests/architecture/kind-table.ts`.

## Imports

- Need more than the contract allows: declare the narrow input in your own `ports/` and receive the real object by shape. Do not add an edge.
- Pure folders (`domain/`, `ports/`, `contract/`, `shared/domain/`, `shared/ports/`) import no package and no Node builtin but `node:path` and `node:crypto`, and read no `process`: Biome for `PURE_FOLDERS` (`biome-guards-bite.arch.test.ts`), the kind gate (`kinds.ts`) elsewhere.

## Context shape

`src/contexts/<ctx>/`, mirrored by `tests/contexts/<ctx>/`:

| Folder | Holds |
| --- | --- |
| `glossary.md` | the context's language, in English |
| `contract/` | what another context or presentation reads: types, published ports |
| `domain/` | aggregate, value objects, rules, order |
| `ports/` | what the context needs, one interface per file, types only |
| `application/` | use cases, and an implementation of a contract port that is not a command |
| `infrastructure/` | adapters of `ports/`, every piece of I/O |

- A folder of `src/` holds at most 10 files, by `folder-size.arch.test.ts`: split by concept. `tests/` is outside the cap.
- A port is declared by the side that needs it and named by capability.
- An adapter implements one port and does I/O and format translation only.
- A class takes its ports in the constructor, typed as the port.

## Size and names

- Biome caps file length, function length, cognitive complexity and parameter count (3 for a function, 5 for a constructor); `biome-size-guards.arch.test.ts` names the folders given a higher file cap. Split instead of using `biome-ignore`.
- Split a file by concept, and a function by naming each branch or step as its own function.
- A name states the intention; `executeInternal` means no concept was found. Extract a copied block at its second caller.

## Type honesty and comments

- No `as unknown as`, `as any` or `as never` in `src/` or `tests/`, no `@ts-expect-error` or `@ts-ignore` in `src/`: `scripts/check-cli-type-honesty.mjs` at the repository root, run from there (`CASTS_ALLOWED` lists each survivor). A test proving non-compilation may use `@ts-expect-error`. Biome `noTsIgnore` refuses `@ts-ignore` everywhere.
- Comment only what code and names cannot say: a constraint types miss, a measured host quirk, a refused simpler shape. Delete one that restates code or narrates history. Name no ticket, PR, commit, date, review or URL. A paragraph belongs in `aidd_docs/memory/`.

## Process

The CLI exits when the action resolves.

- Never fire and forget: `unref()` and floating promises die with the process (`noFloatingPromises`). Deferred work rides an online command (`ONLINE_COMMAND_PATHS`, `src/presentation/hooks/update-notice-hooks.ts`), awaits behind a timeout, or runs detached. The hot path is offline: read cache, print, return.
- Assert a side effect against the built binary (e2e or `pnpm smoke`).
- `stdout` carries info, success and results; `stderr` carries debug, warnings and errors. A conflict or skip is `warn`, never `error`. End with a one-line summary.
- Rendering lives in `presentation/presenters/`; deciding lives in the use case.
- Exit `0` when the command did what was asked, `1` otherwise. A thrown error exits through `failCommand` (`EXIT_CODES`); a result that reports a failure (a refused telemetry step, a failed marketplace refresh, an unhealthy `doctor`) calls `output.exit(1)` in its controller. A command may exit before its use case on a refusal.

## Exceptions in force

Each stays until its own condition holds; a new deviation is a row here, in the PR that needs it.

- `shared/domain/` imports `node:path` (`paths.model.ts`, `source-parsing.ts`, `layout/aidd-layout.ts`); closes when none does.
- `userConfigDirOf` sits in `composition/user-config-dir.ts`; closes when a second context reads it and it moves to `shared/domain`.
- `Prompter` has no contract suite: it answers a person at a terminal, e2e journeys drive the real adapter.
- `STORED_ANSWERS` (`kind-answer-rules.ts`) and `STORED_VOCABULARY` (`tool-addition-cost.arch.test.ts`) list stored values answered verbatim; a value a method can answer is asked, not listed.
- Written limits no gate sees: `.md` filenames (Biome lints source only), an aliased or destructured token read (`token-owner.grit`), an empty catch inside template text (`no-swallowed-catch.grit`), an element-access alias of a profile (`profile` rule).
- Per-context test overrides in `biome.json` cover `tests/contexts` and `tests/shared` only: orchestration, presentation, composition, e2e and golden tests may import any kit.
