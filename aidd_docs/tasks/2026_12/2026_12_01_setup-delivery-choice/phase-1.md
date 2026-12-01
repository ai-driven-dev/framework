---
status: pending
---

# Instruction: Each tool declares its delivery routes per scope, and each scope records its delivery

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
└── cli/
    ├── src/
    │   ├── composition/
    │   │   └── tool-profiles/
    │   │       └── claude.ts ✏️
    │   └── contexts/
    │       ├── host-registration/
    │       │   ├── glossary.md ✏️
    │       │   ├── contract/
    │       │   │   └── native-registration-spec.ts ✏️
    │       │   └── domain/
    │       │       └── native-registration/
    │       │           ├── marketplace-routes.ts ✅
    │       │           └── native-activation.ts ✏️
    │       ├── installation/
    │       │   ├── glossary.md ✏️
    │       │   ├── contract/
    │       │   │   └── setup/
    │       │   │       └── delivery-options.model.ts ✅
    │       │   └── domain/
    │       │       └── manifest/
    │       │           └── tool-entry.ts ✏️
    │       └── tools/
    │           ├── glossary.md ✏️
    │           ├── contract/
    │           │   └── tool-profile.ts ✏️
    │           └── domain/
    │               └── profile/
    │                   └── plugin-answers.ts ✏️
    └── tests/
        ├── contexts/
        │   ├── host-registration/
        │   │   └── domain/
        │   │       └── native-registration/
        │   │           └── marketplace-routes.unit.test.ts ✅
        │   ├── installation/
        │   │   ├── contract/
        │   │   │   └── setup/
        │   │   │       └── delivery-options.model.unit.test.ts ✅
        │   │   └── domain/
        │   │       └── manifest/
        │   │           └── tool-entry.unit.test.ts ✏️
        │   └── tools/
        │       ├── domain/
        │       │   └── profile/
        │       │       └── plugin-answers.unit.test.ts ✏️
        │       └── testing/
        │           └── profile-conformance.contract.ts ✏️
        └── golden/
            ├── snapshots/
            │   └── tool-support/
            │       └── surface.json ✏️
            └── tool-support-surface.golden.test.ts ✏️
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | `ProfileBuilder` profiles: plugin CLI with and without scope arguments, with a shared-project route, with a declarative shared settings file, without a plugin CLI | profiles built | system |
| Happy path | Ask the routes of each profile at `user`, `project`, `local` | claude: marketplace at all three, the project one hosted-only and shared; codex: marketplace at user only; copilot: marketplace at user and a hosted-only shared one at project; files where today's layout places files | system |
| Happy path | `deliveryOptions` over routes plus facts (binary present, hosted verified, recorded delivery) | options in matrix order, the recommended one preselected, the recorded one preselected when still offered | system |
| Edge case | Binary absent | marketplace listed unavailable with reason `<binary> CLI not on PATH`, files preselected | system |
| Edge case | Hosted not verified at a hosted-only route | that route listed unavailable with its reason | system |
| Edge case | One option only | `question: false`, the option and its reason | system |
| Edge case | A tool entry without `delivery` | read as `marketplace` for a tool with a plugin CLI, `files` otherwise | system |
| Edge case | A tool entry with an unknown `delivery` value | read as absent; saved back unchanged only when the entry is rewritten | system |
| Edge case | A profile declaring a shared-project route without a hosted capability | conformance fails | system |

## Tasks to do

### `1)` Lock today's per-tool answers

> Safety net before `plugin-answers.ts` and the activation answers change.

1. Run `pnpm test:arch`, `tool-support-surface.golden`, `translate-install.golden`, the `plugin-answers` and `native-activation` units; record the green baseline.
2. Open point 10: run the previous published CLI's `aidd sync --global` on a user manifest whose tool entry carries `delivery`; record whether the field survives. The outcome is a written limit in the glossary, not code.

### `2)` Marketplace routes are host data

> A tool says, per scope, how its own CLI registers a catalog and whether a machine's build may go there.

1. `native-registration-spec.ts`: `NativeActivationSpec` gains `sharedProjectArgs?: readonly string[]` (the arguments that register in the committed project file). `NativeRegistrationAnswers` gains `marketplaceRoutes(scope: "user" | "project" | "local")` returning `{ shared: boolean; catalogs: "any" | "hosted" } | null`.
2. `domain/native-registration/marketplace-routes.ts`: the pure derivation. User: a plugin CLI. Local: `scopeArgs.project` declared (the plugins' enablement for this project; the registration stays the machine's one). Project: `sharedProjectArgs` declared (CLI), or `MarketplaceSettings` declared with no machine-local file (declarative); both `catalogs: "hosted"` and require `unattendedGitCatalog` (#1465). Nothing else.
3. `claude.ts` declares `sharedProjectArgs: ["--scope", "project"]` with the measured version. No other profile changes: codex gets user only from its missing `scopeArgs`, copilot gets a declarative project route from its settings section.
4. `native-activation.ts` answers from the derivation.

### `3)` Files routes are tools data

> A tool says, per scope, whether files can be its delivery and where they land.

1. `tool-profile.ts`: `PluginAnswers` gains `filesRoute(scope)`: `{ lands: string } | null`, from today's flat placement, materializing layout or user files folder; `materializesFromBuiltTree()` keeps its meaning for a tool with one route.
2. `plugin-answers.ts` answers it; no profile changes in this phase.

### `4)` Offered options and the preselection

> One pure rule turns routes and facts into what setup offers.

1. `delivery-options.model.ts`: input type declared here (`routes`, `binaryOnPath`, `hostedVerified`, `recorded`), output `{ options, preselected, question }`, each unavailable option with its reason. Order: marketplace before files; at claude's project scope, shared before local when hosted is verified, local first otherwise (spec flow D).
2. Unit test first, one case per matrix cell, red before the rule exists.

### `5)` The scope records its delivery

> Rerun and switch read what the person chose, not a guess.

1. `tool-entry.ts`: optional `delivery: "files" | "marketplace" | "shared-marketplace"`, parsed and serialized; `deliveryOf(entry, hasPluginCli)` gives today's value when absent.
2. Glossaries: delivery, delivery route, files route, shared marketplace, recorded delivery.

### `6)` The matrix is a frozen surface

> The tool-support golden shows every cell.

1. `tool-support-surface.golden.test.ts`: each tool gains `delivery: { user, project, local }`, each a list of `{ route, catalogs }`; `pnpm golden:update tool-support`; read the diff (only the new field; claude, codex, copilot files routes still absent until phase 2).
2. `profile-conformance.contract.ts`: a shared-project route without `unattendedGitCatalog` fails, proven on a profile built to break it.

### `7)` Plants

> Each guard reddens its own test only.

1. Plants: drop the hosted-only flag on the shared route; let local appear without `scopeArgs.project`; preselect files while marketplace is available; read an absent `delivery` as `files` for claude; accept a shared route without a Git capability.
2. `pnpm test:mutation:installation` and `pnpm test:mutation:host-registration` on the new files; no survivor.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | baseline green; the downgrade result written in the installation glossary |
| 2 | routes per profile equal the matrix's marketplace cells; no tool id in the derivation |
| 3 | files routes equal today's placements for every tool |
| 4 | one passing case per matrix cell, each seen red first |
| 5 | a manifest without `delivery` round-trips unchanged; a legacy entry reads as today's delivery |
| 6 | golden diff adds only `delivery`; conformance fails on the broken profile |
| 7 | each plant reddens its own test only; no surviving mutant on the new files |
