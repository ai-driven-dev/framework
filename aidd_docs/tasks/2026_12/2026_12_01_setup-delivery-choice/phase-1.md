---
status: pending
---

# Instruction: Delivery as profile data, the question, files delivery

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
└── cli/
    ├── src/
    │   ├── composition/
    │   │   ├── orchestration/
    │   │   │   └── setup.ts ✏️
    │   │   └── tool-profiles/
    │   │       ├── claude.ts ✏️
    │   │       ├── codex.ts ✏️
    │   │       └── copilot.ts ✏️
    │   ├── contexts/
    │   │   ├── host-registration/
    │   │   │   ├── contract/
    │   │   │   │   └── native-registration-spec.ts ✏️
    │   │   │   └── domain/
    │   │   │       └── native-registration/
    │   │   │           ├── marketplace-routes.ts ✅
    │   │   │           └── native-activation.ts ✏️
    │   │   ├── installation/
    │   │   │   ├── application/
    │   │   │   │   ├── install/
    │   │   │   │   │   └── install-user-plugins.use-case.ts ✏️
    │   │   │   │   ├── materialize/
    │   │   │   │   │   ├── plugin-placement.ts ✏️
    │   │   │   │   │   └── rematerialize-plugin.ts ✏️
    │   │   │   │   └── plugin/
    │   │   │   │       └── add/
    │   │   │   │           ├── place-plugin.use-case.ts ✏️
    │   │   │   │           └── resolve-added-plugin-source.use-case.ts ✏️
    │   │   │   ├── contract/
    │   │   │   │   ├── installation.error.ts ✏️
    │   │   │   │   └── setup/
    │   │   │   │       └── delivery-options.model.ts ✅
    │   │   │   └── domain/
    │   │   │       └── manifest/
    │   │   │           └── tool-entry.ts ✏️
    │   │   └── tools/
    │   │       ├── contract/
    │   │       │   └── tool-profile.ts ✏️
    │   │       └── domain/
    │   │           ├── profile/
    │   │           │   └── plugin-answers.ts ✏️
    │   │           └── sections/
    │   │               └── layout-section.ts ✏️
    │   ├── orchestration/
    │   │   ├── setup/
    │   │   │   ├── run-setup.use-case.ts ✏️
    │   │   │   ├── setup-flow.model.ts ✏️
    │   │   │   ├── setup-machine-scope.use-case.ts ✏️
    │   │   │   └── delivery/
    │   │   │       ├── choose-delivery.use-case.ts ✅
    │   │   │       └── delivery-questions.ts ✅
    │   │   └── sync/
    │   │       └── settings/
    │   │           └── activate-native-tools.use-case.ts ✏️
    │   └── presentation/
    │       ├── controllers/
    │       │   └── setup/
    │       │       ├── setup-flags.controller.ts ✏️
    │       │       └── setup-request.controller.ts ✏️
    │       ├── errors/
    │       │   └── installation-error-messages.presenter.ts ✏️
    │       └── presenters/
    │           └── setup/
    │               └── setup.presenter.ts ✏️
    └── tests/
        ├── contexts/
        │   ├── host-registration/
        │   │   └── domain/
        │   │       └── native-registration/
        │   │           └── marketplace-routes.unit.test.ts ✅
        │   └── installation/
        │       ├── application/
        │       │   └── materialize/
        │       │       └── plugin-placement.unit.test.ts ✏️
        │       ├── contract/
        │       │   └── setup/
        │       │       └── delivery-options.model.unit.test.ts ✅
        │       └── domain/
        │           └── manifest/
        │               └── tool-entry.unit.test.ts ✏️
        ├── e2e/
        │   └── setup-delivery.e2e.test.ts ✅
        ├── golden/
        │   └── snapshots/
        │       ├── help/
        │       │   └── surface.json ✏️
        │       └── tool-support/
        │           └── surface.json ✏️
        └── orchestration/
            └── setup/
                └── delivery/
                    └── choose-delivery.use-case.unit.test.ts ✅
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | `cli-sandbox.builder.ts`, `--source local --path tests/fixtures/framework-real`, `#!/bin/sh` stubs for `claude`, `codex`, `copilot` logging argv | built CLI reaches only stubs | cli |
| Happy path | `setup --ide claude --plugins recommended --delivery files` | flat build under `.claude/`; no stub call; entry records `files` | cli |
| Happy path | `setup --global --ide claude,codex,copilot --plugins recommended --delivery files` | files under relocated `~/.claude/`, `~/.codex/`, `~/.copilot/`; nothing under the project | cli |
| Happy path | `setup --ide claude --plugins recommended`, no `--delivery` | marketplace as today, recorded `marketplace` | cli |
| Happy path | interactive run, scripted prompter | one question for claude, none for codex or copilot at project scope | system |
| Edge case | `--delivery marketplace`, `copilot` off `PATH` | exit 1, binary-missing text, nothing written | cli |
| Edge case | interactive, `copilot` off `PATH`, user scope | marketplace unavailable with its reason, files preselected | system |
| Edge case | `--delivery marketplace --ide opencode` | `opencode: files (no plugin CLI)` | cli |
| Edge case | `--delivery bogus` | exit 1, the spec's text | cli |
| Edge case | recorded `marketplace`, rerun `--delivery files` | exit 1, `DeliverySwitchUnsupportedError` (deleted by phase 2) | cli |
| Edge case | entry without `delivery` | read as today's delivery; round-trips unchanged | system |
| Teardown | remove the sandbox | gone | system |

## Tasks to do

### `1)` Baseline and downgrade check

> Safety net and open point 3.

1. Green baseline: `pnpm test:arch`, `pnpm test:e2e`, `tool-support-surface.golden`, `translate-install.golden`.
2. Open point 3 for `delivery`; the result is a written limit in the installation glossary.

### `2)` Routes are profile data

> Every matrix cell from declarations, no tool id in code.

1. `native-registration-spec.ts`: `NativeRegistrationAnswers.marketplaceRoutes(scope)`, derived in `marketplace-routes.ts`: user when a plugin CLI exists; project when `scopeArgs.project` exists (claude, enablement only, machine registration).
2. `layout-section.ts`: `nativeLayout` takes `files` (a flat placement) and `userFiles`; `claude.ts`, `codex.ts`, `copilot.ts` declare them from their existing flat layouts and `{home}/.claude`, `{home}/.copilot`, codex's `globalFiles`.
3. `tool-profile.ts`, `plugin-answers.ts`: `filesRoute(scope)`, `materializesFromBuiltTree(delivery)`.
4. Golden `tool-support`: each tool gains `delivery: { user, project }`; read the diff.

### `3)` The rule and the record

> Options, preselection, and what the scope chose.

1. `delivery-options.model.ts`: input declared here (routes, binary on `PATH`, recorded); output options in matrix order, preselection, `question`, reasons. One unit case per cell, red first.
2. `tool-entry.ts`: optional `delivery`; `deliveryOf(entry, hasPluginCli)`.

### `4)` Placement follows the delivery

> Files delivery is the host's flat build.

1. `plugin-placement.ts`: `placementModeOf(tool, delivery)`; threaded through `place-plugin.use-case.ts`, `rematerialize-plugin.ts`, `resolve-added-plugin-source.use-case.ts`, `install-user-plugins.use-case.ts`.
2. `activate-native-tools.use-case.ts`: a `files` tool is not activated.

### `5)` Flag, question, summary

> One value per run, one question where there is a choice.

1. `--delivery <marketplace|files>` in `setup-flags.controller.ts`, a scripting flag in `setup-request.controller.ts`; carried on `setup-flow.model.ts`.
2. `delivery/choose-delivery.use-case.ts` (deps: `Prompter`, routes, binary, recorded): asks via `delivery-questions.ts` when interactive, else flag, recorded, preselection; refuses binary-missing for all tools before any write; refuses a changed delivery with `DeliverySwitchUnsupportedError`.
3. Called by `run-setup.use-case.ts` and `setup-machine-scope.use-case.ts` before installing; the choice is recorded.
4. `setup.presenter.ts`: delivery on #1468's per-tool line; texts in `installation-error-messages.presenter.ts`.

### `6)` Plants, mutation, real hosts

> Each guard reddens its own test; real binaries load the files.

1. Plants: offer marketplace with the binary absent; ask a single-option tool; activate a `files` tool; place claude flat under `marketplace`; read absent `delivery` as `files` for claude. `pnpm test:mutation:installation`, `pnpm test:mutation:tools`.
2. Maintainer, from the repository root after `cd cli && pnpm build`:

```sh
export SANDBOX="$(mktemp -d -t aidd-delivery)" && export HOME="$SANDBOX/home" && mkdir -p "$HOME"
export XDG_CONFIG_HOME="$HOME/.config" XDG_CACHE_HOME="$HOME/.cache" XDG_DATA_HOME="$HOME/.local/share"
export CLAUDE_CONFIG_DIR="$HOME/.claude" CODEX_HOME="$HOME/.codex" COPILOT_HOME="$HOME/.copilot" COPILOT_CACHE_HOME="$HOME/.cache/copilot"
export AIDD_USER_CONFIG_DIR="$HOME/.config/aidd" FRAMEWORK="$PWD" AIDD="$PWD/cli/dist/cli.js"
cd "$(mktemp -d -t aidd-delivery-project)" && git init -q
node "$AIDD" setup --ide claude,codex,copilot --plugins recommended --delivery files --source local --path "$FRAMEWORK"
node "$AIDD" setup --global --ide claude,codex,copilot --plugins recommended --delivery files --source local --path "$FRAMEWORK"
node "$AIDD" doctor && node "$AIDD" doctor --global
```

   Expected: no host lists `aidd-framework`; doctor healthy.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | baseline green; downgrade limit written |
| 2 | golden diff adds only `delivery`, equal to the matrix |
| 3 | one passing case per cell, each seen red first; legacy entries round-trip |
| 4 | a files tool gets the flat build and no host call |
| 5 | every e2e row passes on the built CLI; refusals write nothing |
| 6 | each plant reddens its own test; real hosts register nothing |
