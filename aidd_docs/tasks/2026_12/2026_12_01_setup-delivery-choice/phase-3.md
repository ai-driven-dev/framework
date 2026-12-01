---
status: pending
---

# Instruction: Switching delivery, its confirmation, and codex project installs as files only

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
        │   ├── setup-delivery.e2e.test.ts ✏️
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
| Setup | Phase 2 sandbox; stubs log every argv to a file; a project and a user scope set up with marketplace, `--plugins recommended` | recorded `marketplace`, refs on the stubs' log | cli |
| Happy path | `setup --ide copilot --delivery files --yes` on a marketplace project | stub log: `plugin uninstall` per ref, `plugin marketplace remove aidd-framework --force`; flat files written; record `files`; same plugin names as before | cli |
| Happy path | `setup --global --ide codex --delivery files --yes` | `plugin remove` per ref, then `plugin marketplace remove`; codex cache shell purged under containment; files in `~/.codex/` | cli |
| Happy path | `setup --ide claude --delivery marketplace` on a files project | aidd's flat files removed (tracked only), marketplace added at `--scope local`, every previous plugin installed | cli |
| Happy path | `setup --ide claude --delivery files` on a TTY, answer `y` | warning names the plugin count and the erased options; switch done | system |
| Edge case | Same, answer `n` | nothing changed, exit 0, tool line `claude: kept marketplace` | system |
| Edge case | Same, no terminal, no `--yes` | exit 1, the spec's costly-switch text, stub log empty | cli |
| Edge case | Copilot or codex switch without terminal and without `--yes` | proceeds: not costly | cli |
| Edge case | Host refuses the remove mid-switch | that tool reported failed with the host's detail and the retry command; previous delivery left in place; other tools installed; exit 1 | cli |
| Edge case | A legacy codex project (record without `delivery`, refs on the machine-wide registration, a `references.json` claim) | rerun: files written, this project's claim dropped, `~/.codex/config.toml` untouched, warning naming `aidd clean --global` | cli |
| Edge case | New codex project with `--delivery marketplace` | no question, `codex: files (codex has no project marketplace)`, no write to `~/.codex/` | cli |
| Edge case | A file the person edited under a files delivery | switch to marketplace keeps it and warns, as the tracked-file removal does today | cli |
| Teardown | Remove the sandbox | temp root gone | system |

## Tasks to do

### `1)` The cost is host data

> Only the host knows what its remove takes away.

1. `native-registration-spec.ts`: `removalErasesPluginOptions?: true` and `removalKeepsInstalledPlugins?: true`, answered by `native-activation.ts`.
2. `claude.ts` declares the first, `codex.ts` the second, each with the measured version (PR A/B open points table). Copilot declares neither (its remove uninstalls, `forceRemoveArgs` already declared).

### `2)` A switch plan

> From what the scope has to what is asked: steps and cost, nothing else.

1. `delivery-switch.model.ts`: `switchPlan({ recorded, requested, plugins, host })` returns `none`, or `{ withdraw: "registration" | "files", reinstall: plugins, costly: boolean, explicitReinstall: boolean }`. Pure, unit test first per pair of deliveries.

### `3)` Confirm or refuse

> Costly only where the host says so; asked on a terminal, refused without one.

1. `setup-request.controller.ts`: `acceptSwitch` from `--yes`, `canConfirm` from `process.stdout.isTTY`, carried on `SetupFlow`.
2. `confirm-switch.use-case.ts` (`ConfirmSwitch`, deps: `Prompter`): not costly, or `acceptSwitch` with the warning printed, proceeds; `canConfirm` asks; otherwise throws `DeliverySwitchNeedsConfirmationError` with tool, count and old and new delivery.

### `4)` Run the switch

> Remove through what already exists, then install as a first install.

1. `switch-delivery.use-case.ts` (`SwitchDelivery`, deps: `ConfirmSwitch`, `WithdrawFromHost`, the tracked-file removal `RemoveProjectPlugin` or `RemoveUserPlugin` by scope, the claim drop `drop-source-claim.ts`): confirm all tools before withdrawing any; withdraw; hand back the plugin list to reinstall. `explicitReinstall` reinstalls even a ref the host still lists.
2. `choose-delivery.use-case.ts`: a changed delivery goes to `SwitchDelivery`; `DeliverySwitchUnsupportedError` is deleted.
3. `run-setup.use-case.ts`, `setup-machine-scope.use-case.ts`: one tool failing is collected (`{ tool, error, retry }`), the others go on; the result carries the failures; the controller exits 1 when any.
4. Codex at project scope: the routes leave files only, so a legacy record is switched by the same plan with `withdraw: "claim"`: drop this project's claim, touch no registration, warn. Open point 11 decides whether the warning also says skills may appear twice.
5. `setup.presenter.ts`: `switched from <old>`, `kept <old>`, failure lines with the retry command.

### `5)` Plants and mutation

> Each guard reddens its own test only.

1. Plants: withdraw before every confirmation; skip the reinstall on codex; treat copilot as costly; ask without a terminal; let a legacy codex project touch `~/.codex/config.toml`; stop at the first failed tool.
2. `pnpm test:mutation:installation` and `pnpm test:mutation:host-registration` on the changed files; no survivor.

### `6)` Real hosts (maintainer)

> Every delivery switch on the real binaries, in the phase 2 throwaway home.

1. With the phase 2 environment exported, in the same project:

```sh
node "$AIDD" setup --global --ide claude,codex,copilot --plugins recommended --delivery marketplace --source local --path "$FRAMEWORK" --yes
claude plugin list --json; codex plugin list --json; copilot plugin list --json
node "$AIDD" setup --global --ide claude,codex,copilot --delivery files --yes
claude plugin marketplace list --json; codex plugin marketplace list --json; copilot plugin marketplace list --json
node "$AIDD" setup --global --ide claude,codex,copilot --delivery marketplace --source local --path "$FRAMEWORK" --yes
node "$AIDD" doctor --global
```

2. Expected: after the files switch no host lists `aidd-framework` nor any of its refs; after the switch back every plugin is listed again at the build's version; doctor healthy. `$FRAMEWORK` is the checkout phase 2's environment exported.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | only claude is costly, only codex reinstalls explicitly, both from profile data |
| 2 | one case per delivery pair, each seen red first |
| 3 | asked on a terminal, warned under `--yes`, refused otherwise, before any host call |
| 4 | every e2e row passes on the built CLI; a failed tool leaves its previous delivery and exit 1 |
| 5 | each plant reddens its own test only; no surviving mutant on the changed files |
| 6 | real hosts end each switch with exactly the requested delivery and every plugin |
