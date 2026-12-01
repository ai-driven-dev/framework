---
status: pending
---

# Instruction: Files delivery for the hosts with a plugin CLI, the `--delivery` flag and the question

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
    │   │   │   └── contract/
    │   │   │       └── installation.error.ts ✏️
    │   │   └── tools/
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
    │   │   │   ├── delivery/
    │   │   │   │   ├── choose-delivery.use-case.ts ✅
    │   │   │   │   └── delivery-questions.ts ✅
    │   │   │   └── steps/
    │   │   │       └── install-setup-tools.use-case.ts ✏️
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
        ├── e2e/
        │   └── setup-delivery.e2e.test.ts ✅
        ├── golden/
        │   └── snapshots/
        │       ├── help/
        │       │   └── surface.json ✏️
        │       └── tool-support/
        │           └── surface.json ✏️
        ├── contexts/
        │   └── installation/
        │       └── application/
        │           └── materialize/
        │               └── plugin-placement.unit.test.ts ✏️
        ├── orchestration/
        │   └── setup/
        │       └── delivery/
        │           └── choose-delivery.use-case.unit.test.ts ✅
        └── presentation/
            └── controllers/
                └── setup/
                    └── setup-delivery-flags.unit.test.ts ✅
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | Sandbox from `cli-sandbox.builder.ts`, `--source local --path tests/fixtures/framework-real`, `#!/bin/sh` stubs for `claude`, `codex`, `copilot` as in `refused-marketplace-clean.e2e.test.ts` | built CLI reaches only stubs | cli |
| Happy path | `setup --ide claude,copilot --plugins recommended --delivery files` in a project | skills and agents under `.claude/` and `.github/` from the flat build; no stub received `plugin marketplace add`; each tool entry records `files` | cli |
| Happy path | `setup --global --ide claude,codex,copilot --plugins recommended --delivery files` | files under the relocated `~/.claude/`, `~/.codex/`, `~/.copilot/`; nothing written under the project | cli |
| Happy path | `setup --ide claude --plugins recommended` with no `--delivery` | marketplace, as today, recorded `marketplace`; tool line `Installed on claude (marketplace, this machine's build): …` | cli |
| Happy path | Interactive pick, scripted prompter answering the delivery question | one question for claude, none for opencode; the answer is recorded | system |
| Edge case | `--delivery marketplace` with the `copilot` stub off `PATH` | exit 1, the spec's binary-missing text, no file written | cli |
| Edge case | Interactive run with the `copilot` stub off `PATH` | marketplace shown unavailable with its reason, files preselected | system |
| Edge case | `--delivery marketplace --ide opencode` | not refused; tool line `opencode: files (no plugin CLI)` | cli |
| Edge case | `--delivery bogus` | exit 1, `--delivery takes marketplace or files.` | cli |
| Edge case | A scope recorded `marketplace`, rerun with `--delivery files` | exit 1, `DeliverySwitchUnsupportedError`, nothing changed (removed by phase 3) | cli |
| Edge case | User-scope `sync --global` after a files setup | files rebuilt from the framework source; no host call | cli |
| Teardown | Remove the sandbox | temp root gone | system |

## Tasks to do

### `1)` Measure before writing

> A files route is only offered where the host reads it.

1. Open point 8: claude user skills and agents under `~/.claude/`, copilot under `~/.copilot/`; codex's `globalFiles` is already proven. A host that does not read a folder gets no user files route, and the matrix cell is changed in the spec before code.
2. Baseline: `pnpm test:e2e`, `translate-install.golden`, `tool-support-surface.golden` green.

### `2)` Native hosts declare their files routes

> Files delivery reuses each host's flat build, which `aidd translate` already produces.

1. `layout-section.ts`: `nativeLayout` takes an optional `files` flat placement and `userFiles` folder; a profile with one route is unchanged.
2. `claude.ts`, `copilot.ts`, `codex.ts`: `files` from `CLAUDE_FLAT_LAYOUT`, `COPILOT_FLAT_LAYOUT`, `CODEX_FLAT.layout`; `userFiles` `{home}/.claude`, `{home}/.copilot` (from task 1), codex's existing `globalFiles`.
3. `plugin-answers.ts`: `materializesFromBuiltTree(delivery)`; `filesRoute(scope)` now answers for the three hosts.
4. Golden `tool-support`: read the diff, only the three hosts gain files routes.

### `3)` Placement follows the delivery

> One placement decision, read from the recorded delivery.

1. `plugin-placement.ts`: `placementModeOf(tool, delivery)`; `builtTreeModeOf` takes it through. Unit test first: claude with `files` is `built-tree`, with `marketplace` stays `marketplace`.
2. Thread the delivery to `place-plugin.use-case.ts`, `rematerialize-plugin.ts`, `resolve-added-plugin-source.use-case.ts`, `install-user-plugins.use-case.ts`, read from the tool entry through `deliveryOf`.
3. `activate-native-tools.use-case.ts`: a tool recorded `files` is not activated natively, with no warning.

### `4)` The flag and the question

> One value per run; one question per tool that has a choice.

1. `setup-flags.controller.ts`: `--delivery <marketplace|files>`, validated; `setup-request.controller.ts` adds it to the scripting flags.
2. `setup-flow.model.ts`: `delivery?` per run.
3. `delivery/choose-delivery.use-case.ts` (`ChooseDelivery`, deps: `Prompter`, a routes reader, a binary reader, a recorded-delivery reader): per tool and scope, calls `deliveryOptions`; asks through `delivery-questions.ts` when interactive and `question` is true; else takes `--delivery` where offered, the recorded one, then the preselection. Refuses binary-missing `--delivery marketplace` for all tools before any write; refuses a change of a recorded delivery with `DeliverySwitchUnsupportedError`.
4. `run-setup.use-case.ts` and `setup-machine-scope.use-case.ts` call it after the tools are chosen and before anything is installed; `install-setup-tools.use-case.ts` passes the choice to installation, which records it on the tool entry.
5. `setup.presenter.ts`: the tool line names delivery and location on top of #1468's per-host summary; a tool with a single option prints its reason.
6. Error texts in `installation-error-messages.presenter.ts`, worded as the spec.

### `5)` Plants and mutation

> Each guard reddens its own test only.

1. Plants: offer marketplace with the binary absent; ask a tool with one option; ignore `--delivery`; activate a `files` tool natively; place claude flat under `marketplace`; record no delivery.
2. `pnpm test:mutation:installation` and `pnpm test:mutation:tools` on the changed files; no survivor.

### `6)` Real hosts (maintainer)

> The built CLI against the real binaries, in a throwaway home.

1. From the repository root, after `cd cli && pnpm build`:

```sh
export SANDBOX="$(mktemp -d -t aidd-delivery-replay)" && export HOME="$SANDBOX/home" && mkdir -p "$HOME"
export XDG_CONFIG_HOME="$HOME/.config" XDG_CACHE_HOME="$HOME/.cache" XDG_DATA_HOME="$HOME/.local/share"
export CLAUDE_CONFIG_DIR="$HOME/.claude" CODEX_HOME="$HOME/.codex" COPILOT_HOME="$HOME/.copilot" COPILOT_CACHE_HOME="$HOME/.cache/copilot"
export AIDD_USER_CONFIG_DIR="$HOME/.config/aidd" FRAMEWORK="$PWD" AIDD="$PWD/cli/dist/cli.js"
cd "$(mktemp -d -t aidd-delivery-project)" && git init -q
node "$AIDD" setup --ide claude,codex,copilot --plugins recommended --delivery files --source remote
node "$AIDD" setup --global --ide claude,codex,copilot --plugins recommended --delivery files --source remote
node "$AIDD" doctor && node "$AIDD" doctor --global
ls -R .claude .codex .github "$HOME/.claude" "$HOME/.codex" "$HOME/.copilot" | head -100
```

2. Expected: no `aidd-framework` in any host registry (`claude plugin marketplace list --json`, `codex plugin marketplace list --json`, `copilot plugin marketplace list --json` all without it); doctor healthy. Transcript in the PR.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | each user files route is backed by a measurement or a cited host doc |
| 2 | golden diff adds files routes for claude, codex, copilot only |
| 3 | a files tool gets the flat build and no host call; a marketplace tool behaves as today |
| 4 | every e2e row passes on the built CLI; refusals write nothing |
| 5 | each plant reddens its own test only; no surviving mutant on the changed files |
| 6 | real hosts load the files; none registers `aidd-framework` |
