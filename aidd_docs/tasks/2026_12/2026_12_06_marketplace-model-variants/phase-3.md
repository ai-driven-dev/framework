---
status: pending
---

# Instruction: `marketplace publish` builds, verifies and advances each variant on its own

## Architecture projection

```txt
.
├── cli/
│   ├── src/
│   │   ├── composition/
│   │   │   └── orchestration/
│   │   │       └── marketplace-publish.ts ✏️
│   │   ├── orchestration/
│   │   │   ├── marketplace/
│   │   │   │   └── publish/
│   │   │   │       ├── hosted-catalog.ts ✏️
│   │   │   │       ├── publish-marketplaces.use-case.ts ✏️
│   │   │   │       └── publish-tool-catalog.use-case.ts ✏️
│   │   │   └── ports/
│   │   │       └── marketplace-build.ts ✏️
│   │   └── presentation/
│   │       └── presenters/
│   │           └── plugin/
│   │               └── marketplace-publish.presenter.ts ✏️
│   └── tests/
│       ├── golden/
│       │   ├── framework-build.golden.test.ts ✏️
│       │   └── snapshots/
│       │       └── framework-build/ ✏️
│       └── orchestration/
│           └── marketplace/
│               └── publish/
│                   ├── hosted-catalog.unit.test.ts ✏️
│                   ├── publish-marketplaces.use-case.unit.test.ts ✏️
│                   └── publish-tool-catalog.use-case.unit.test.ts ✏️
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | fake tools: claude and codex with a variant, copilot without | three tools, five catalogs | system |
| Happy path | `PublishMarketplaces.execute` | five entries; variants built with their provider, tagged and advanced on `<tool>-models` | system |
| Edge case | the claude variant's verification fails | claude default, codex and codex variant advance; result names `claude (models)` failed at `tagged`; exit 1 | cli |
| Edge case | a default catalog's build | `MarketplaceBuild` receives no provider | system |
| Happy path | golden build of claude and codex marketplace with their variant provider | every role agent carries `model` | system |

## Tasks to do

### `1)` One entry per hosted catalog

> `hostedCatalogOf` lists default and variant; each is published in isolation.

1. Red: `hosted-catalog.unit` (variant entry only where `hostedVariant()` answers), `publish-marketplaces.unit` (variant failure isolated, named, counted).
2. `HostedCatalog` gains `variant?: { provider }`; `ToolPublication` gains `variant?: "models"`.

### `2)` Pinned build for a variant

> The provider reaches the existing pinning step through the build request.

1. Red: `publish-tool-catalog.unit`: provider passed to build and `variant` to tag and advance only for a variant; verification still asks `aidd-framework` at the returned tag.
2. `MarketplaceBuild` request takes `provider?`; `marketplaceBuildOf` forwards it into `createFrameworkBuildUseCase`; its doc comment says the default build is unpinned.
3. Golden: add the claude and codex variant cells; `pnpm golden:update framework-build`; read the diff.
4. Presenter prints `<tool> (models)`.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | Mutation: let one variant's error escape `publishOne`, the isolation test goes red |
| 2 | Mutation: drop the provider forward in `marketplaceBuildOf`, the variant golden cells go red |
