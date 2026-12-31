---
description: CLI structure and its rules
---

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

## Decisions

- The host record belongs to `host-registration`; the manifest stores it opaque.
- Owned files are regenerated, co-owned ones merged: `cli/src/shared/domain/merge.ts`.
- A build leaves `{{TOOLS}}` for a Copilot install to resolve, and the install writes the manifest the build synthesizes.
- One hooks descriptor per tool, one merge engine; `cli/assets/hooks-runtime/` adapters import nothing from the CLI.
- An OpenCode or Kilo bridge starts every bridge's `PostToolUse` scripts together on the first call; `PreToolUse` stays in order so a refusal stops the rest.
- A tool reading only AGENTS.md gets a plugin's rules in one marked block there.

## Invariants

- A machine-scope deletion proves, through `realpath`, its path is strictly inside its owner.
- Machine claims change under an inter-process lock, never stolen for age.
- `git` exports `GIT_*` into every child; strip them before reading a repository.
- `AIDD_BUILD_OUT_DIR` accepts only `dist` or a folder under `.e2e-build/`: the build empties it.

## Known limits

- A plugin's MCP file gets no Windows launch rewrite (`npx` to `cmd /c npx`). No plugin ships one today, and whether each host needs it is unverified.
