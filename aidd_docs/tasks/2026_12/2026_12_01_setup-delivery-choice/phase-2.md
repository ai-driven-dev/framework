---
status: pending
---

# Instruction: Switches with confirmation; codex project as files only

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
    │   │       └── codex.ts ✏️
    │   ├── contexts/
    │   │   ├── host-registration/
    │   │   │   ├── contract/
    │   │   │   │   └── native-registration-spec.ts ✏️
    │   │   │   └── domain/
    │   │   │       └── native-registration/
    │   │   │           └── native-activation.ts ✏️
    │   │   └── installation/
    │   │       └── contract/
    │   │           ├── installation.error.ts ✏️
    │   │           └── setup/
    │   │               └── delivery-switch.model.ts ✅
    │   ├── orchestration/
    │   │   └── setup/
    │   │       ├── run-setup.use-case.ts ✏️
    │   │       ├── setup-flow.model.ts ✏️
    │   │       ├── setup-machine-scope.use-case.ts ✏️
    │   │       └── delivery/
    │   │           ├── choose-delivery.use-case.ts ✏️
    │   │           ├── confirm-switch.use-case.ts ✅
    │   │           └── switch-delivery.use-case.ts ✅
    │   └── presentation/
    │       ├── controllers/
    │       │   └── setup/
    │       │       └── setup-request.controller.ts ✏️
    │       ├── errors/
    │       │   └── installation-error-messages.presenter.ts ✏️
    │       └── presenters/
    │           └── setup/
    │               └── setup.presenter.ts ✏️
    └── tests/
        ├── contexts/
        │   └── installation/
        │       └── contract/
        │           └── setup/
        │               └── delivery-switch.model.unit.test.ts ✅
        ├── e2e/
        │   └── setup-delivery-switch.e2e.test.ts ✅
        └── orchestration/
            └── setup/
                └── delivery/
                    ├── confirm-switch.use-case.unit.test.ts ✅
                    └── switch-delivery.use-case.unit.test.ts ✅
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | phase 1 sandbox; scopes set up as marketplace with `--plugins recommended` | recorded `marketplace` | cli |
| Happy path | `setup --global --ide copilot --delivery files` | stub log: `plugin uninstall` per ref, `marketplace remove --force`; files written; same plugins | cli |
| Happy path | `setup --global --ide codex --delivery files` | `plugin remove` per ref before `marketplace remove` (no `enabled = true` left); files in `~/.codex/` | cli |
| Happy path | `setup --ide claude --delivery marketplace` on a files project | tracked files removed, marketplace added, every plugin installed with its options via `--config` | cli |
| Edge case | claude switch losing something, terminal, answer `n` | nothing changed, exit 0, `claude: kept marketplace` | system |
| Edge case | same, no terminal, no `--yes` | exit 1, lossy-switch text, stub log empty | cli |
| Edge case | host refuses the remove | tool failed with retry command, previous delivery kept, others installed, exit 1 | cli |
| Edge case | legacy codex project (no `delivery`, machine refs, `references.json` claim) | files written, claim dropped, `~/.codex/config.toml` untouched, duplicate-skill warning naming `aidd clean --global` | cli |
| Edge case | new codex project, `--delivery marketplace` | `codex: files (codex has no project marketplace)`; no write to `~/.codex/` | cli |
| Teardown | remove the sandbox | gone | system |

## Tasks to do

### `1)` The cost is host data

> Only the host knows what its remove takes.

1. `native-registration-spec.ts`: `removalErasesPluginOptions` (claude), `removalKeepsInstalledPlugins` (codex), answered by `native-activation.ts`, declared in `claude.ts`, `codex.ts` with the measured version.

### `2)` Plan, confirm, switch

> Remove through what exists, carry the options, install as a first install.

1. `delivery-switch.model.ts`: `switchPlan({ recorded, requested, plugins, host })` → `none` or `{ withdraw, reinstall, carryOptions, lossy, explicitReinstall }`; one unit case per pair, red first.
2. `setup-request.controller.ts`: `acceptSwitch` from `--yes`, `canConfirm` from `process.stdout.isTTY`, on `setup-flow.model.ts`.
3. `confirm-switch.use-case.ts` (deps: `Prompter`): not lossy or `acceptSwitch` proceeds (warning printed); `canConfirm` asks; else `DeliverySwitchNeedsConfirmationError`.
4. `switch-delivery.use-case.ts` (deps: `ConfirmSwitch`, `WithdrawFromHost`, `RemoveProjectPlugin` or `RemoveUserPlugin`, `drop-source-claim.ts`, an options reader over the host's settings): confirm all tools first; read options; withdraw (refs, then marketplace); return plugins and options for the reinstall, which passes `--config`. Written limit: sensitive options (open point 2).
5. `choose-delivery.use-case.ts`: a changed delivery goes to the switch; `DeliverySwitchUnsupportedError` deleted.

### `3)` Per-tool failure and codex at project scope

> One tool's failure never stops another.

1. `run-setup.use-case.ts`, `setup-machine-scope.use-case.ts`: failures collected `{ tool, error, retry }`; the controller exits 1 when any.
2. codex project: routes give files only; a legacy record switches with `withdraw: "claim"` and the duplicate-skill warning.
3. `setup.presenter.ts`: `switched from`, `kept`, failure lines.

### `4)` Plants, mutation, real hosts

> Each guard reddens its own test; real binaries end with exactly the requested delivery.

1. Plants: withdraw before every confirmation; skip codex's reinstall; drop `--config` on reinstall; ask without a terminal; touch `~/.codex/config.toml` from a project; stop at the first failure. `pnpm test:mutation:installation`, `pnpm test:mutation:host-registration`.
2. Maintainer, phase 1 environment exported, same project:

```sh
node "$AIDD" setup --global --ide claude,codex,copilot --plugins recommended --delivery marketplace --source local --path "$FRAMEWORK" --yes
node "$AIDD" setup --global --ide claude,codex,copilot --delivery files --yes
claude plugin marketplace list --json; codex plugin marketplace list --json; copilot plugin marketplace list --json
node "$AIDD" setup --global --ide claude,codex,copilot --delivery marketplace --source local --path "$FRAMEWORK" --yes
node "$AIDD" doctor --global
```

   Expected: no `aidd-framework` after the files switch; every plugin back after the return; doctor healthy.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | only claude loses options, only codex reinstalls explicitly, from profile data |
| 2 | one case per delivery pair, red first; options restored on claude; refused before any host call when unconfirmed |
| 3 | a failed tool keeps its delivery, others install, exit 1; legacy codex project switched with no write to the machine registration |
| 4 | each plant reddens its own test; real hosts follow each switch |
