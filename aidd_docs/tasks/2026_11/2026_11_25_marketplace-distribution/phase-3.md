---
status: pending
---

# Instruction: `aidd marketplace publish` composes build, tag, verify and advance per tool

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
└── cli/
    ├── src/
    │   ├── composition/
    │   │   └── orchestration/
    │   │       └── marketplace-publish.ts ✅
    │   ├── orchestration/
    │   │   ├── marketplace/
    │   │   │   └── publish/
    │   │   │       ├── publish-marketplaces.use-case.ts ✅
    │   │   │       └── publish-tool-catalog.use-case.ts ✅
    │   │   └── ports/
    │   │       └── marketplace-build.ts ✅
    │   └── presentation/
    │       ├── controllers/
    │       │   └── plugin/
    │       │       ├── marketplace-publish.controller.ts ✅
    │       │       └── marketplace.controller.ts ✏️
    │       ├── errors/
    │       │   └── error-messages.presenter.ts ✏️
    │       └── presenters/
    │           └── plugin/
    │               └── marketplace-publish.presenter.ts ✅
    └── tests/
        ├── e2e/
        │   └── marketplace-publish.e2e.test.ts ✅
        ├── golden/
        │   └── snapshots/
        │       └── help/
        │           └── surface.json ✏️
        ├── orchestration/
        │   └── marketplace/
        │       └── publish/
        │           ├── publish-marketplaces.use-case.unit.test.ts ✅
        │           └── publish-tool-catalog.use-case.unit.test.ts ✅
        └── presentation/
            ├── controllers/
            │   └── plugin/
            │       └── marketplace-publish.controller.unit.test.ts ✅
            └── presenters/
                └── plugin/
                    └── marketplace-publish.presenter.unit.test.ts ✅
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | Sandbox with a bare remote made by the test and `#!/bin/sh` stubs for `claude`, `codex`, `copilot` replaying the recorded Git-catalog steps | built CLI reaches only stubs | cli |
| Happy path | `aidd marketplace publish --release v1.0.0 --remote <url> --redirect <bare>` | exit 0; one line per hosted tool; tag and branch per tool on the bare remote | cli |
| Edge case | One stub lists a wrong version | exit 1; that tool reported "tagged, not verified", its branch absent; the others advanced; the summary names it | cli |
| Edge case | One tool's build fails | that tool reported failed with nothing pushed; the others advanced; exit 1 | system |
| Edge case | No `--remote` | refused by the option parser, exit 1 | cli |
| Edge case | `--release 1.0.0` | refused before any build | cli |
| Teardown | Remove the sandbox, remotes and staging dirs | no `aidd-` temp dir left | system |

## Tasks to do

### `1)` A build port orchestration can call

> Translate stays unchanged; the scenario receives a build through its own port.

1. `orchestration/ports/marketplace-build.ts` (`MarketplaceBuild`): `build({ tool, sourceDir, outDir })`, resolving when the tree is written.
2. Implemented in `composition/orchestration/marketplace-publish.ts` (that folder's tenth file) from `createFrameworkBuildUseCase` with mode `marketplace`, `force: false` and no provider.

### `2)` One tool

> Build, tag, verify, advance, in that order, for one tool.

1. `publish-tool-catalog.use-case.ts` (`PublishToolCatalog`, deps: `MarketplaceBuild`, `createStagingDirectory`, `TagCatalogRelease`, `VerifyCatalogInstall`, `AdvanceStableCatalog`; five, the cap). Request: tool id, catalog and manifest paths from its profile, release, source dir, remote, optional redirect. Each step's error travels; the result records how far it got (`built`, `tagged`, `verified`, `advanced` or `stale`).
2. Unit tests with doubles: advance never runs after a failed verify or a refused tag; verify reads the tag, never the branch; the redirect reaches both tag and verify.

### `3)` Every tool

> Select the qualifying tools, isolate each failure.

1. `publish-marketplaces.use-case.ts` (`PublishMarketplaces`, deps: `ToolCatalog`, `PublishToolCatalog`): tools whose `cliShape().unattendedGitCatalog` is set (or an answer method added back here, with this first caller) and whose profile has a marketplace build; per tool a catch on a line tagged `// @policy report-and-continue`, collecting `{ scope: tool, error, reached }`; result `{ tools, failedCount }`.
2. Unit tests: a failure in tool A (build, tag race, verify, binary missing) leaves B published; an empty selection is refused; selection follows the profile capability, not a list.

### `4)` The command

> A thin controller under the existing `marketplace` group.

1. `marketplace-publish.controller.ts`: `marketplace publish --release <vX.Y.Z> --remote <url> [--source <dir>] [--redirect <path>]`, registered from `marketplace.controller.ts`, not in the interactive `MENU`. `--remote` is required: the CLI holds no distribution URL. `--redirect` makes git, the CLI's and the hosts', fetch and push `<path>` whenever it is asked for `<url>`.
2. Not added to `ONLINE_COMMAND_PATHS`: a maintainer command needs no update notice.
3. `marketplace-publish.presenter.ts`: one line per tool, reading how far it got (`tagged, not verified` when verification failed after the tag), the failed tool with its worded error, a one-line summary; exit 1 through `output.exit` when `failedCount > 0`.
4. Words in `error-messages.presenter.ts` for every new error code of phases 1 and 2, each naming the next step.
5. `pnpm golden:update help-surface`, read the diff: one new subcommand.
6. `marketplace-publish.e2e.test.ts`: the journeys of the test scope through the built binary in `cli-sandbox.builder.ts`.

### `5)` Plants

> Orchestration has no mutation scope: its guards are proven by hand.

1. Plant per guard, each reddening only its test: advance before verify; rethrow in the per-tool catch; drop the capability filter; pass a provider to the build; exit 0 with a failed tool; report `verified` for a tool that only got `tagged`; drop the redirect on the verify call.
2. `pnpm lint`, `pnpm typecheck`, `pnpm test:arch` green: no new context edge, folder caps and the 5-dependency cap held.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | the port builds the same tree `aidd translate --as marketplace` writes; translate source unchanged |
| 2 | a failed verify leaves the stable branch unmoved and the tool reported `tagged, not verified` |
| 3 | one tool's failure, whatever the step, leaves the others advanced |
| 4 | exit codes, lines and remote refs match the test scope through the built binary; help golden shows `marketplace publish` |
| 5 | each plant reddens its own test only; arch gate green |
