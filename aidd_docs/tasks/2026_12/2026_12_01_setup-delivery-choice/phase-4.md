---
status: pending
---

# Instruction: The hosted catalog at user scope: derived, registered, adopted, switched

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
    │   │   │   ├── glossary.md ✏️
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
    │   │   │   ├── glossary.md ✏️
    │   │   │   ├── application/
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
    │   │   │   │       └── hosted-source-ownership.ts ✅
    │   │   │   └── infrastructure/
    │   │   │       └── marketplace/
    │   │   │           ├── marketplace-list-parsers.ts ✏️
    │   │   │           └── marketplace-registry-reader.ts ✏️
    │   │   └── installation/
    │   │       └── contract/
    │   │           └── setup/
    │   │               └── delivery-switch.model.ts ✏️
    │   ├── orchestration/
    │   │   ├── setup/
    │   │   │   ├── setup-flow.model.ts ✏️
    │   │   │   ├── setup-machine-scope.use-case.ts ✏️
    │   │   │   └── delivery/
    │   │   │       ├── choose-catalog.use-case.ts ✅
    │   │   │       └── switch-delivery.use-case.ts ✏️
    │   │   └── sync/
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
        │   │   ├── application/
        │   │   │   └── hosted/
        │   │   │       └── resolve-catalog-location.use-case.unit.test.ts ✅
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
            └── setup/
                └── delivery/
                    └── choose-catalog.use-case.unit.test.ts ✅
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | Maintainer gate: new recordings (task 1); e2e sandbox with stubs replaying them, `AIDD_HOSTED_CATALOG_REMOTE` pointing at a bare repository the test builds with tags and stable branches per tool | built CLI reaches only stubs and the bare repository | cli |
| Happy path | `setup --global --ide claude,codex,copilot --plugins recommended --source remote --release v9.1.0`, the release verified for all three | claude and copilot stubs receive `plugin marketplace add <url>#<tool>-v9.1.0`, codex `<url> --ref codex-v9.1.0`; record provenance `git`; line `Catalog: hosted, release v9.1.0` | cli |
| Happy path | Same with `--catalog local` | local build registered, as today | cli |
| Happy path | Flow C: stubs report `aidd-framework` from the hosted URL at `claude-v9.0.0`, no record | no remove, no add; adopted with provenance read from the host; plugins updated through phase 2's path | cli |
| Happy path | Flow E: hosted to local and local to hosted at user scope | claude costly (confirmation as phase 3), codex explicit reinstall, copilot `--force` remove then add | cli |
| Edge case | Release tag absent, or present but not on the stable tip | default: local build with the notice `<tool>: no verified hosted catalog for <release>, using this machine's build`; `--catalog hosted`: exit 1, the spec's text | cli |
| Edge case | Release older than the first hosted release | as tag absent, whatever the remote holds | system |
| Edge case | `--source local`, `HEAD`, a branch, a fork | local build; `--catalog hosted` refused with the spec's text | cli |
| Edge case | `--catalog hosted --delivery files` | exit 1 before any write | cli |
| Edge case | `aidd-framework` registered from another URL | refused, the spec's foreign-source text, nothing removed | cli |
| Edge case | Remote unreachable during derivation | default: local build with a notice; `--catalog hosted`: that tool failed (flow H), others installed | cli |
| Edge case | Project run for claude "this machine only" with `--catalog local` while the machine holds the hosted registration | refused for claude with the spec's cross-scope text; the user registration untouched; other tools installed | cli |
| Edge case | Host refuses the Git add | the existing native refusal with the host's detail, tool failed, others installed | cli |
| Teardown | Remove the sandbox and the bare repository | temp roots gone | system |

## Tasks to do

### `1)` Recordings (maintainer gate)

> The Git steps setup relies on, recorded once for the three hosts.

1. Measure open points 2, 3, 4 and 12 by hand first; a result contradicting this phase changes the phase before code.
2. Extend `recordGitCatalog` in `cli/scripts/host-recording.mjs` (PR B's served catalog, tags `v1.0.0` and `v1.1.0`, plugin `p` at `1.0.0` and `1.1.0`), keeping every step of the union of #1465 and the upgrade branch:
   - `marketplace-list-from-git`: `plugin marketplace list --json` after `add-git-at-ref`, every host.
   - `add-git-over-local`: add `<markets>/a`, then the URL at `v1.0.0`; registry and exit status.
   - `remove-git-with-plugins`: after `install-from-git`, `plugin marketplace remove mk-one` (copilot without, then with `--force`); `plugin list --json`, registry, cache tree.
   - `re-add-git-other-ref`: after a fresh add at `v1.0.0` and install, add at `v1.1.0`; registry, `plugin list --json` (open point 1, used by phase 5).
3. `pnpm record:host claude|codex|copilot` on the pinned versions. A recording replaces its host's previous one; read every diff.

### `2)` Where a hosted catalog is, and whether it is verified

> Distribution derives; nobody asks.

1. Open point 9 settled: `hosted-eligibility.ts` holds the first hosted release and the rule: official repository (`DEFAULT_FRAMEWORK_REPO`), ref `vX.Y.Z` at or after that release, tag `releaseTagName(tool, version)` among the stable tip's tags (`catalog-refs.ts`, PR A).
2. `contract/hosted/catalog-location.ts`: `HOSTED_CATALOG_REMOTE`, `CatalogLocation = { kind: "hosted"; url; ref } | { kind: "local-build" }`, and the reason a hosted one is unavailable.
3. `application/hosted/resolve-catalog-location.use-case.ts` (`ResolveCatalogLocation`, deps: `CatalogRemote`): one session per run, `readRefs` per tool; unreachable is a reason, never a throw. First check `readRefs` costs one `ls-remote` and no fetch; if it fetches, add a read-only `refsOf(remote, refs)` over #1467's runner instead.
4. `composition/contexts/distribution.ts`: `AIDD_HOSTED_CATALOG_REMOTE` override.

### `3)` A Git source on the host is proven and owned

> Ours by URL, foreign otherwise, never by name alone.

1. `native-marketplace-source.ts`: provenance kind `git` (`url`, `ref`), read and validated; an older record without it stays legacy.
2. `marketplace-registry-reader.ts` (claude) and `marketplace-list-parsers.ts` (codex, copilot) read a Git source into it, shapes from task 1's recordings.
3. `hosted-source-ownership.ts`: `owned` when the URL equals the hosted remote (normalized: trailing `.git`, case of host), `foreign` otherwise.
4. `native-catalog-proof.ts`, `catalog-source-guard.ts`, `marketplace-registration-guard.ts`: a Git registration is judged by ownership; a foreign one throws the existing conflict refusal with the spec's text; an owned one with no record is adopted.
5. `register-marketplace.ts`: the target is a `CatalogLocation`; hosted goes through #1465's `addGitMarketplace` with the profile's ref syntax; the local branch is unchanged.
6. Contract suites run on the fakes and the new recordings.

### `4)` Setup picks the location per tool

> Default hosted when verified; the current registration's kind kept on a rerun.

1. `setup-flags.controller.ts`, `setup-request.controller.ts`: `--catalog <hosted|local>`, a scripting flag; the pre-run refusals of the spec.
2. `delivery/choose-catalog.use-case.ts` (`ChooseCatalog`, deps: `ResolveCatalogLocation`, the recorded-provenance reader): `--catalog`, else the current registration's kind, else hosted when eligible, else local build.
3. `build-marketplace-for-tool.use-case.ts`: no build for a tool whose location is hosted.
4. `delivery-switch.model.ts` and `switch-delivery.use-case.ts`: the hosted and local-build pair, same costs as phase 3.
5. `setup.presenter.ts`: the catalog line, the adopt line, the fallback notice; `catalog-error-messages.presenter.ts`: the texts.

### `5)` Plants and mutation

> Each guard reddens its own test only.

1. Plants: accept a tag off the stable tip; accept a release before the floor; derive hosted from a fork; own a registration by name with another URL; build the tree for a hosted tool; remove before adopting; give codex `#ref`.
2. `pnpm test:mutation:distribution` and `pnpm test:mutation:host-registration` on the changed files; no survivor.

### `6)` Real hosts (maintainer)

> The published catalogs, in a throwaway home.

1. With the phase 2 environment exported, after PR C's first release `vN`:

```sh
node "$AIDD" setup --global --ide claude,codex,copilot --plugins recommended --source remote --release vN --yes
claude plugin marketplace list --json; codex plugin marketplace list --json; copilot plugin marketplace list --json
node "$AIDD" setup --global --ide claude,codex,copilot --catalog local --yes
node "$AIDD" setup --global --ide claude,codex,copilot --catalog hosted --yes
claude plugin marketplace remove aidd-framework && claude plugin marketplace add "https://github.com/ai-driven-dev/marketplaces.git#claude-vN"
node "$AIDD" setup --global --ide claude --plugins recommended --yes
node "$AIDD" doctor --global
```

2. Expected: each host lists `aidd-framework` from the hosted URL at `<tool>-vN`, then from the local build, then hosted again, each time with every plugin; the hand-made claude registration is adopted with no remove; doctor healthy.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | recordings committed by a maintainer; every replay suite green; open points 2, 3, 4 answered in the plan |
| 2 | eligibility unit cases for each condition, each seen red first; one session per run |
| 3 | contract suites green on fakes and recordings; a foreign URL is refused with nothing removed |
| 4 | every e2e row passes on the built CLI; refusals write nothing |
| 5 | each plant reddens its own test only; no surviving mutant on the changed files |
| 6 | real hosts follow each request exactly; adoption removes nothing |
