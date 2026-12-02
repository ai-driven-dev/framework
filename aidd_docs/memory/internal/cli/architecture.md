# CLI Architecture

## Contexts

The contexts live under `cli/src/contexts/`; orchestration, presentation and composition are layers above them.

```mermaid
flowchart TD
    subgraph ctx [contexts]
        Translate["translate: a plugin rewritten for one tool"] --> Tools["tools: what each AI tool declares"]
        Install["installation: the manifests and every file written against them"] --> Tools
        Host["host-registration: a host's registry, and driving its CLI"] --> Tools
        Dist["distribution: marketplaces, trust, cache, fetches"] --> Auth["auth: the one GitHub token"]
        Update["update: the installed CLI against its latest release"] --> Auth
        Claims["machine-claims: who claims machine-scope state, when deleting it is safe"]
        Telemetry["telemetry: usage records, ledger, attribution, reports"]
        Recipes["recipes: recipe validation"]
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
    Orch -->|doctor| Auth
    Orch -->|telemetry| Telemetry
    Install -.->|handed in by shape| Translate
    Install -.-> Host
    Install -.-> Dist
    Claims -.-> Install
    Claims -.-> Dist
    ctx --> Shared["shared"]
```

## Layers

- A context exposes `contract/`; `domain/` is pure, `ports/` its needs, `application/` its use cases, `infrastructure/` all I/O.
- Need more than a contract: a narrow port fed by shape, not a new edge in `cli/tests/architecture/allowed-edges.ts`.
- Orchestration chains use cases and holds no rule, file read or process.
- Presentation parses and renders, use cases decide; only presentation ends a run.
- `cli/src/composition/container.ts` wires each context lazily; only `composition/` imports `shared/infrastructure/`.

## Decisions

- Biome and the architecture tests hold every import; each rule names its gate.
- One reason to change per context; a new tool costs one profile and one registration line.
- The host record belongs to `host-registration`; the manifest stores it opaque.
- Owned files are regenerated, co-owned ones merged: `cli/src/shared/domain/merge.ts`.
- A build leaves `{{TOOLS}}` for a Copilot install to resolve, and the install writes the manifest the build synthesizes.
- One hooks descriptor per tool, one merge engine; `cli/assets/hooks-runtime/` adapters import nothing from the CLI.
- A tool reading only AGENTS.md gets a plugin's rules in one marked block there.
- The manifest writes v9 only and reads v8 as v9 until its first save.
- One `aidd-framework` registration per machine, at user scope.
- A marketplace is its declared name plus its plugin set.
- Enabling or uninstalling a plugin carries its own scope.
- `clean` drives each host's own CLI, never a registry file.
- `aidd update` reads the latest version from npm.

## Invariants

- A machine-scope deletion proves, through `realpath`, its path is strictly inside its owner.
- Machine claims change under an inter-process lock, never stolen for age.
- Only `auth` reads the token variable or `auth.json`.
- A tool id appears only where `cli/tests/architecture/tool-addition-cost.arch.test.ts` allows: its profile, the registration list, its behaviour folder, its telemetry source, `USAGE_TOOLS`.
- `git` exports `GIT_*` into every child; strip them before reading a repository.
- `AIDD_BUILD_OUT_DIR` accepts only `dist` or a folder under `.e2e-build/`: the build empties it.
