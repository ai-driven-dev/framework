# CLI Architecture

## Contexts

The bounded contexts under `cli/src/contexts/`. Orchestration, presentation and composition are layers above them, not contexts.

| Context | Owns | Reads |
| --- | --- | --- |
| `tools` | what each AI tool declares: where its files land, how it takes plugins, what a build emits for it | |
| `translate` | a canonical plugin rewritten in memory for one tool; `aidd translate` writes the result | `tools` |
| `installation` | the project and user manifests, and every file written, restored or removed against them | `tools` |
| `host-registration` | what a host's own registry holds, and the calls to its CLI that change it | `tools` |
| `distribution` | registered marketplaces, their trust and cache, catalogue and release fetches | `auth` |
| `machine-claims` | which projects still claim machine-scope state, and when destroying it is safe | |
| `auth` | the one GitHub token: kept, found, checked, removed | |
| `update` | the installed CLI against its latest release, and the notice that one exists | `auth` |
| `telemetry` | usage records read from each tool's transcripts, the ledger, attribution and reports | |
| `recipes` | whether a recipe sheet is valid | |

```mermaid
flowchart TD
    subgraph ctx [contexts]
        Translate["translate"] --> Tools["tools"]
        Install["installation"] --> Tools
        Host["host-registration"] --> Tools
        Dist["distribution"] --> Auth["auth"]
        Update["update"] --> Auth
        Claims["machine-claims"]
        Telemetry["telemetry"]
        Recipes["recipes"]
    end
    Entry["cli.ts"] --> Root["composition root"]
    Root -->|wires| Pres["presentation"]
    Pres --> Orch["orchestration"]
    Pres -->|application and contract| ctx
    Orch --> Install
    Orch --> Host
    Orch --> Dist
    Orch --> Claims
    Orch --> Tools
    Orch --> Auth
    Orch --> Telemetry
    Install -.->|handed in by shape| Translate
    Install -.-> Host
    Install -.-> Dist
    Claims -.-> Install
    Claims -.-> Dist
    ctx --> Shared["shared"]
```

| Scenario | Contexts it chains |
| --- | --- |
| `setup` | `distribution`, `installation`, `tools` |
| `sync` | `host-registration`, `installation`, `machine-claims`, `tools` |
| `plugin`, `marketplace`, `clean` | `distribution`, `host-registration`, `installation`, `machine-claims` |
| `doctor` | `auth`, `distribution`, `host-registration`, `installation`, `tools` |

## Layers

- Inside a context: `contract/` is all another context may read; `domain/` holds the rules and stays pure; `ports/` names what the context needs; `application/` holds use cases; `infrastructure/` does all I/O.
- A context needing more than another's contract declares a narrow port and receives the real object by shape: a new edge in `cli/tests/architecture/allowed-edges.ts` is the last resort.
- Orchestration chains use cases and owns no rule: it reads no file and starts no process.
- Presentation talks to the person: a controller parses, a use case decides, a presenter renders. Only presentation ends a run, through an exit the root wires.
- The composition root, `cli/src/composition/container.ts`, builds each context's wiring on first use. Only it and `cli.ts` import `shared/infrastructure/`; tool profiles live beside it as data.
- `shared/` holds only what two contexts need: one caller means the code belongs to that caller.

## Decisions

| Decision | Why |
| --- | --- |
| Biome and the architecture tests hold every import | a rule nothing fails for drifts; each rule in the CLI names its gate |
| The host record's shape lives in `host-registration`; the manifest stores it opaque | only host registration knows what the record means |
| Owned files are regenerated, co-owned files are merged | `MergeStrategy` in `cli/src/shared/domain/merge.ts` decides per file |
| The manifest writes v9 only, and reads v8 as v9 until its first save | a v8 manifest carried host registrations inline; refusing it would orphan them |
| One `aidd-framework` registration per machine, at user scope | per-project sources made hosts disagree: Codex and Copilot refuse a second source, Claude repoints the machine |
| A marketplace is its declared name plus its plugin set | Claude silently repoints a known name, so aidd refuses a different catalogue under it |
| Enabling a plugin carries its own scope | without it, every Claude enablement landed machine-wide |
| `aidd update` reads the latest version from npm | a GitHub release read needs a token while the repository is private |
| A build leaves `{{TOOLS}}` unresolved on Copilot; an install resolves it to `.github/` | a build is location-independent; only an install knows its tool directory |
| An install writes the plugin manifest the build synthesizes | a manifest then never names a component or field its files do not match |
| A tool reading guidance only from AGENTS.md lists a plugin's rules there | one marked block beside the team's text; unpaired markers are refused |
| One hooks descriptor per tool, one merge engine, one host adapter per hook-delivering tool | adapters in `cli/assets/hooks-runtime/` import nothing from the CLI |

## Invariants

- Scope is `project` or `user`, which is machine-wide; aidd's own machine state sits under the user config dir, which `AIDD_USER_CONFIG_DIR` moves.
- `clean` goes through each host's own CLI, never a registry file, and deletes only what aidd wrote.
- A machine-scope deletion first proves its path sits strictly inside the owning directory, through `realpath`; a `..` segment or a later symlink is refused.
- Machine claims change under an inter-process lock over load, mutation and save; it is never stolen for age, so contention cannot lose a claim.
- Only `auth` reads the token variable or `auth.json`.
- A tool id appears only in its profile and the registration list.
- `git` exports `GIT_*` into every child; strip them before reading a repository.
- The build empties its output; `AIDD_BUILD_OUT_DIR` accepts only `dist` or a folder under `.e2e-build/`.
