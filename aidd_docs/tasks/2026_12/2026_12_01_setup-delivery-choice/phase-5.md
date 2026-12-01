---
status: pending
---

# Instruction: A hosted registration follows new releases, and sync, doctor and clean read it

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
└── cli/
    ├── src/
    │   ├── composition/
    │   │   └── tool-profiles/
    │   │       ├── claude.ts ✏️
    │   │       ├── codex.ts ✏️
    │   │       └── copilot.ts ✏️
    │   ├── contexts/
    │   │   ├── host-registration/
    │   │   │   ├── application/
    │   │   │   │   ├── check-marketplace-source.use-case.ts ✏️
    │   │   │   │   └── inspect/
    │   │   │   │       └── inspect-host-marketplace-sources.use-case.ts ✏️
    │   │   │   ├── contract/
    │   │   │   │   └── native-registration-spec.ts ✏️
    │   │   │   └── domain/
    │   │   │       └── source/
    │   │   │           └── marketplace-source-drift.ts ✏️
    │   │   └── installation/
    │   │       └── contract/
    │   │           └── setup/
    │   │               └── delivery-switch.model.ts ✏️
    │   ├── orchestration/
    │   │   ├── doctor/
    │   │   │   ├── check-registration.use-case.ts ✏️
    │   │   │   └── resolve-registered-builds.use-case.ts ✏️
    │   │   ├── setup/
    │   │   │   └── delivery/
    │   │   │       └── switch-delivery.use-case.ts ✏️
    │   │   └── sync/
    │   │       └── run-user-scope-sync.use-case.ts ✏️
    │   └── presentation/
    │       └── presenters/
    │           ├── doctor.presenter.ts ✏️
    │           └── setup/
    │               └── setup.presenter.ts ✏️
    └── tests/
        ├── e2e/
        │   └── setup-hosted-catalog.e2e.test.ts ✏️
        └── orchestration/
            ├── clean/
            │   └── clean-hosted-registration.integration.test.ts ✅
            └── doctor/
                └── check-registration-hosted.integration.test.ts ✅
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | Phase 4 sandbox; bare repository with `v9.1.0` and `v9.2.0` verified for every tool; a user scope registered hosted at `v9.1.0` with plugins | registered at `<tool>-v9.1.0` | cli |
| Happy path | `setup --global --ide claude,codex,copilot --release v9.2.0` | each host moved to `<tool>-v9.2.0` by its measured route (open point 1); every plugin listed at the new version; tool line `moved to v9.2.0` | cli |
| Happy path | Rerun at `v9.2.0` | no host call but the update check; lines `(unchanged)` | cli |
| Happy path | `sync --global` | hosted registration kept at its tag; no local build registered in its place; plugins behind their catalog updated (upgrade fix) | cli |
| Happy path | `doctor --global` with the scope's framework source at `v9.2.0` and a host still at `v9.1.0` | finding `version-behind` naming the tag and `aidd setup --global` | cli |
| Happy path | `clean --global --force` | each host's `aidd-framework` removed through its CLI, refs uninstalled; no `cache/built/` entry expected for a hosted tool | cli |
| Edge case | claude move is costly (open point 1 says re-add uninstalls or refuses) | confirmation as phase 3; refused without terminal and without `--yes` | cli |
| Edge case | Older release requested than the one registered | not moved: the registered tag is newer; notice, exit 0 | cli |
| Edge case | Project `clean` on a claude `--scope local` hosted registration | removed at local scope only; the user registration untouched | cli |
| Teardown | Remove the sandbox and the bare repository | temp roots gone | system |

## Tasks to do

### `1)` The measured move per host

> Open point 1 decides the route; the route is host data.

1. From phase 4's `re-add-git-other-ref` recordings: per host, `refMove: "re-add" | "remove-then-add"` in `native-registration-spec.ts`, declared in each profile with the measured version; with `remove-then-add`, the phase 3 costs apply.
2. If claude's re-add refuses or loses options, set the spec's flow B on claude to confirmed-as-costly and close its open question.

### `2)` Move to a new release

> A new verified release is a ref change, planned as a switch.

1. `delivery-switch.model.ts`: plan kind `move-ref` from the recorded tag and the derived one; never towards an older release.
2. `switch-delivery.use-case.ts`: `re-add` adds at the new ref then updates plugins; `remove-then-add` withdraws, adds, reinstalls.
3. `setup.presenter.ts`: `moved to <release>`.

### `3)` Sync keeps what setup chose

> No network on sync; a hosted registration is never replaced by the local build.

1. `run-user-scope-sync.use-case.ts` and the project sync path: a tool whose provenance is `git` keeps its registration; only plugin updates run.

### `4)` Doctor reads the tag

> Behind means the scope's framework release is newer than the registered tag.

1. `marketplace-source-drift.ts`: for a `git` provenance, the version is the tag's; compared with the framework source release the scope records; `version-behind` and `version-ahead` as for a built path. Builds on #1469's stale-build finding.
2. `check-marketplace-source.use-case.ts`, `inspect-host-marketplace-sources.use-case.ts`, `check-registration.use-case.ts`, `resolve-registered-builds.use-case.ts`: no built path expected for a hosted tool.
3. `doctor.presenter.ts`: the hosted finding names the tag and the command.

### `5)` Clean removes a hosted registration through the host

> The existing order; only the source kind is new.

1. Integration test first: project and global clean on a `git` provenance, each host, refs uninstalled at their scope, registration removed, no path whitelist touched. Code changes only where the test is red.

### `6)` Plants and mutation

> Each guard reddens its own test only.

1. Plants: move towards an older tag; let sync repoint to the local build; read a hosted version from a path; skip the reinstall after `remove-then-add`; remove a user registration from a project clean.
2. `pnpm test:mutation:host-registration` and `pnpm test:mutation:installation` on the changed files; no survivor.

### `7)` Real hosts (maintainer)

> Two published releases, in a throwaway home.

1. With the phase 2 environment exported, once two hosted releases `vN` and `vM` (newer) exist:

```sh
node "$AIDD" setup --global --ide claude,codex,copilot --plugins recommended --source remote --release vN --yes
node "$AIDD" setup --global --ide claude,codex,copilot --source remote --release vM --yes
claude plugin list --json; codex plugin list --json; copilot plugin list --json
node "$AIDD" sync --global && node "$AIDD" doctor --global
node "$AIDD" clean --global --force
claude plugin marketplace list --json; codex plugin marketplace list --json; copilot plugin marketplace list --json
```

2. Expected: every plugin at `vM`'s versions after the second setup; sync changes nothing; doctor healthy; after clean no host lists `aidd-framework`.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | each host's move route is declared from a recording; flow B's claude cost written in the spec |
| 2 | a new release moves every host and keeps every plugin; an older one moves nothing |
| 3 | sync never registers the local build over a hosted registration |
| 4 | doctor reports a hosted tag behind with the command, and nothing for a current one |
| 5 | clean removes hosted registrations through each host at the right scope |
| 6 | each plant reddens its own test only; no surviving mutant on the changed files |
| 7 | real hosts follow the release and are left clean |
