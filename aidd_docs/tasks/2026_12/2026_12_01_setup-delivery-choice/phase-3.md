---
status: pending
---

# Instruction: Hosted catalog: follow the stable branch, pin a release, adopt

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
└── cli/
    ├── scripts/
    │   └── host-recording.mjs ✏️
    ├── src/
    │   ├── composition/
    │   │   ├── contexts/
    │   │   │   └── distribution.ts ✏️
    │   │   └── orchestration/
    │   │       └── setup.ts ✏️
    │   ├── contexts/
    │   │   ├── distribution/
    │   │   │   ├── application/
    │   │   │   │   └── hosted/
    │   │   │   │       └── resolve-catalog-location.use-case.ts ✅
    │   │   │   ├── contract/
    │   │   │   │   └── hosted/
    │   │   │   │       └── catalog-location.ts ✅
    │   │   │   └── domain/
    │   │   │       └── hosted/
    │   │   │           └── hosted-eligibility.ts ✅
    │   │   ├── host-registration/
    │   │   │   ├── application/
    │   │   │   │   ├── check-marketplace-source.use-case.ts ✏️
    │   │   │   │   └── register/
    │   │   │   │       ├── native-catalog-proof.ts ✏️
    │   │   │   │       └── marketplace/
    │   │   │   │           ├── catalog-source-guard.ts ✏️
    │   │   │   │           ├── marketplace-registration-guard.ts ✏️
    │   │   │   │           └── register-marketplace.ts ✏️
    │   │   │   ├── domain/
    │   │   │   │   ├── record/
    │   │   │   │   │   └── native-marketplace-source.ts ✏️
    │   │   │   │   └── source/
    │   │   │   │       ├── hosted-source-ownership.ts ✅
    │   │   │   │       └── marketplace-source-drift.ts ✏️
    │   │   │   └── infrastructure/
    │   │   │       └── marketplace/
    │   │   │           ├── marketplace-list-parsers.ts ✏️
    │   │   │           └── marketplace-registry-reader.ts ✏️
    │   │   └── installation/
    │   │       └── contract/
    │   │           └── setup/
    │   │               └── delivery-switch.model.ts ✏️
    │   ├── orchestration/
    │   │   ├── doctor/
    │   │   │   └── check-registration.use-case.ts ✏️
    │   │   ├── setup/
    │   │   │   └── delivery/
    │   │   │       ├── choose-catalog.use-case.ts ✅
    │   │   │       └── switch-delivery.use-case.ts ✏️
    │   │   └── sync/
    │   │       ├── run-user-scope-sync.use-case.ts ✏️
    │   │       └── settings/
    │   │           └── build-marketplace-for-tool.use-case.ts ✏️
    │   └── presentation/
    │       ├── controllers/
    │       │   └── setup/
    │       │       ├── setup-flags.controller.ts ✏️
    │       │       └── setup-request.controller.ts ✏️
    │       ├── errors/
    │       │   └── catalog-error-messages.presenter.ts ✏️
    │       └── presenters/
    │           └── setup/
    │               └── setup.presenter.ts ✏️
    └── tests/
        ├── contexts/
        │   ├── distribution/
        │   │   └── domain/
        │   │       └── hosted/
        │   │           └── hosted-eligibility.unit.test.ts ✅
        │   └── host-registration/
        │       ├── domain/
        │       │   └── source/
        │       │       └── hosted-source-ownership.unit.test.ts ✅
        │       └── testing/
        │           ├── host-marketplace-sources.contract.ts ✏️
        │           └── recorded-host-behavior.contract.ts ✏️
        ├── e2e/
        │   └── setup-hosted-catalog.e2e.test.ts ✅
        ├── fixtures/
        │   └── hosts/
        │       ├── codex-0.172.0/
        │       │   └── observations.json ✏️
        │       └── copilot-1.0.114/
        │           └── observations.json ✏️
        ├── golden/
        │   └── snapshots/
        │       └── help/
        │           └── surface.json ✏️
        └── orchestration/
            ├── clean/
            │   └── clean-hosted-registration.integration.test.ts ✅
            └── setup/
                └── delivery/
                    └── choose-catalog.use-case.unit.test.ts ✅
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | new recordings (task 1); stubs replay them; `AIDD_HOSTED_CATALOG_REMOTE` points at a bare repository with `<tool>` branches and `<tool>-v9.1.0`, `<tool>-v9.2.0` tags | built CLI reaches only stubs and the bare repository | cli |
| Happy path | `setup --global --ide claude,codex,copilot --plugins recommended` | claude, copilot `add <url>#<tool>`, codex `--ref <tool>`; provenance `git`; `Catalog: hosted, following <tool>` | cli |
| Happy path | advance the branches, rerun | `marketplace update` (codex `upgrade`) then #1471's per-plugin update; claude options unchanged; `updated p 9.1.0 → 9.2.0` | cli |
| Happy path | `--release v9.1.0`, then `--release v9.2.0` | pinned `#<tool>-v9.1.0`; then remove, add at `-v9.2.0`, reinstall with `--config`; `moved to v9.2.0` | cli |
| Happy path | following ↔ pinned ↔ `--catalog local` | remove, add, reinstall, options carried; no manual step | cli |
| Happy path | hand-made `aidd-framework` from our URL, no record | adopted, no remove; codex then updated (it keeps the old plugin version after a repoint) | cli |
| Happy path | `sync --global`, `doctor --global`, `clean --global --force` | sync keeps the Git registration; doctor reads version from the tag or #1471's `plugin-outdated`; clean removes refs then the registration through each host | cli |
| Edge case | release before the floor, or no `<tool>` branch serving it | default: local build with a notice; `--catalog hosted`: exit 1 | cli |
| Edge case | `--source local`, `HEAD`, a fork | local build; `--catalog hosted` refused | cli |
| Edge case | `aidd-framework` from another URL | foreign-source refusal, nothing removed | cli |
| Edge case | claude project "this machine only" asking another location than the machine's | refused with the cross-scope text; user registration untouched | cli |
| Edge case | remote unreachable | default: local build with a notice; `--catalog hosted`: tool failed, others installed | cli |
| Teardown | remove sandbox and bare repository | gone | system |

## Tasks to do

### `1)` Measure and record (maintainer gate)

> Open points 1, 2 and 4 first; then the steps setup relies on.

1. Open points 1 and 2 by hand; open point 4 with PR C's maintainer.
2. `recordGitCatalog` in `cli/scripts/host-recording.mjs`, starting from the union of #1465 and #1471: `add-git-at-branch`, `marketplace-update-branch`, `plugin-update-from-branch`, `marketplace-list-from-git`, `re-add-git-other-ref` (refused), `remove-git-with-plugins` (copilot with and without `--force`), `add-git-over-local`, claude `install --config`. Capture `config.toml` and `settings.json` each step.
3. `pnpm record:host claude|codex|copilot`; read every diff.

### `2)` Where the hosted catalog is

> Distribution derives; nobody asks.

1. `hosted-eligibility.ts`: official repository; release at or after the floor; following requires the `<tool>` branch tip to carry a release tag at or after the floor; pinned requires the tag (`catalog-refs.ts`, PR A).
2. `catalog-location.ts`: `HOSTED_CATALOG_REMOTE`, `CatalogLocation = { kind: "hosted"; url; ref; mode: "following" | "pinned" } | { kind: "local-build" }`.
3. `resolve-catalog-location.use-case.ts` (deps: `CatalogRemote`): one session per run; unreachable is a reason. If `readRefs` fetches more than `ls-remote`, add a read-only port over #1467's runner.
4. `distribution.ts`: `AIDD_HOSTED_CATALOG_REMOTE`.

### `3)` A Git source is proven and owned

> Ours by URL, never by name.

1. `native-marketplace-source.ts`: provenance `git`; `marketplace-registry-reader.ts` (claude) and `marketplace-list-parsers.ts` (codex, copilot `URL:` and `GitHub:` rows) read it; the ref from codex `config.toml` and copilot `settings.json`.
2. `hosted-source-ownership.ts`: owned when the normalized URL equals the hosted remote.
3. `native-catalog-proof.ts`, `catalog-source-guard.ts`, `marketplace-registration-guard.ts`: foreign → existing refusal; owned without record → adopted.
4. `register-marketplace.ts`: hosted through #1465's `addGitMarketplace` with the profile's ref syntax.

### `4)` Setup, switches, sync, doctor, clean

> Default following; a pin only when asked; current kind kept on rerun.

1. `--catalog <hosted|local>` in `setup-flags.controller.ts`; refusals in `setup-request.controller.ts`; an explicit `--release` means pinned.
2. `choose-catalog.use-case.ts` (deps: `ResolveCatalogLocation`, provenance reader): flag, else the current registration's mode, else following when eligible, else local build.
3. `delivery-switch.model.ts`, `switch-delivery.use-case.ts`: following, pinned and local-build pairs, and a pin change, all remove-first with options carried; following → update in place.
4. `build-marketplace-for-tool.use-case.ts`: no build for a hosted tool. `run-user-scope-sync.use-case.ts`: a Git registration is never replaced by the local build. `marketplace-source-drift.ts`, `check-marketplace-source.use-case.ts`, `check-registration.use-case.ts`: version from a pinned tag; following relies on #1471's `plugin-outdated`. Clean: integration test first, code only where red.
5. `setup.presenter.ts`, `catalog-error-messages.presenter.ts`: catalog line, adopt line, fallback notice, texts.

### `5)` Plants, mutation, real hosts

> Each guard reddens its own test; the published catalogs on real binaries.

1. Plants: re-add without removing; drop `--config`; own by name; build a tree for a hosted tool; let sync repoint to the local build; skip codex's update after adoption; give codex `#ref`. `pnpm test:mutation:distribution`, `pnpm test:mutation:host-registration`.
2. Maintainer, phase 1 environment exported, after PR C's first releases `vN` and a newer `vM`:

```sh
node "$AIDD" setup --global --ide claude,codex,copilot --plugins recommended --yes
node "$AIDD" setup --global --ide claude,codex,copilot --release vN --yes
node "$AIDD" setup --global --ide claude,codex,copilot --release vM --yes
node "$AIDD" setup --global --ide claude,codex,copilot --catalog local --yes
claude plugin marketplace remove aidd-framework && claude plugin marketplace add "https://github.com/ai-driven-dev/marketplaces.git#claude"
node "$AIDD" setup --global --ide claude --yes
node "$AIDD" doctor --global && node "$AIDD" clean --global --force
```

   Expected: each step lists `aidd-framework` from the requested location with every plugin; claude options survive each step; the hand-made registration is adopted with no remove; nothing left after clean.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | open points 1, 2, 4 answered in the plan; recordings committed; replay suites green |
| 2 | one eligibility case per condition, red first; one session per run |
| 3 | contract suites green on fakes and recordings; foreign URL refused, nothing removed |
| 4 | every e2e row passes on the built CLI; options carried across every remove |
| 5 | each plant reddens its own test; real hosts follow every request |
