---
status: pending
---

# Instruction: Distribution publishes a catalog to a version tag and advances its stable branch

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
└── cli/
    ├── src/
    │   ├── composition/
    │   │   └── contexts/
    │   │       └── distribution.ts ✏️
    │   └── contexts/
    │       └── distribution/
    │           ├── glossary.md ✏️
    │           ├── application/
    │           │   └── publish/
    │           │       ├── advance-stable-catalog.use-case.ts ✅
    │           │       └── tag-catalog-release.use-case.ts ✅
    │           ├── contract/
    │           │   ├── distribution.error.ts ✏️
    │           │   └── publish/
    │           │       └── catalog-publication.ts ✅
    │           ├── domain/
    │           │   └── publish/
    │           │       ├── catalog-refs.ts ✅
    │           │       ├── hosted-catalog-name.ts ✅
    │           │       └── publication-decision.ts ✅
    │           ├── infrastructure/
    │           │   └── publish/
    │           │       └── git-catalog-remote-adapter.ts ✅
    │           └── ports/
    │               └── catalog-remote.ts ✅
    └── tests/
        ├── contexts/
        │   └── distribution/
        │       ├── application/
        │       │   └── publish/
        │       │       ├── advance-stable-catalog.use-case.unit.test.ts ✅
        │       │       └── tag-catalog-release.use-case.unit.test.ts ✅
        │       ├── domain/
        │       │   └── publish/
        │       │       ├── catalog-refs.unit.test.ts ✅
        │       │       ├── hosted-catalog-name.unit.test.ts ✅
        │       │       └── publication-decision.unit.test.ts ✅
        │       ├── ports/
        │       │   └── catalog-remote.contract.test.ts ✅
        │       └── testing/
        │           ├── catalog-remote.contract.ts ✅
        │           ├── catalog-remote.fake.ts ✅
        │           └── git-remote.builder.ts ✅
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | A bare repository in a temp dir under the git sandbox environment (`GIT_CONFIG_GLOBAL=/dev/null`, `GIT_CONFIG_NOSYSTEM=1`, own `HOME`) | empty remote, no machine config read | system |
| Happy path | Tag `claude` at `v1.0.0` on an empty remote, then advance | `refs/tags/claude-v1.0.0` and `refs/heads/claude` on one commit | system |
| Happy path | Tag `v1.1.0` after `v1.0.0`, then advance | the new commit's parent is the previous stable tip; the branch fast-forwards | system |
| Edge case | Replay `v1.1.0` with the same tree | no ref changes, result `already-tagged` | system |
| Edge case | Replay `v1.1.0` with another tree | `CatalogTagConflictError`, nothing pushed | system |
| Edge case | Tag and advance `v1.0.1` after `v1.1.0` | tag pushed, branch stays on `v1.1.0`, result `stale` | system |
| Edge case | Stable tip carries no release tag | `UntaggedStableTipError`, nothing pushed | system |
| Edge case | Advance a version never tagged | `CatalogTagMissingError` | system |
| Edge case | Catalog named other than `aidd-framework` | `HostedCatalogNameError` before any remote call | system |
| Edge case | Version `v1.2.0-rc.1` or `1.2.0` | `InvalidReleaseVersionError` | system |
| Edge case | Branch moved by someone else between read and push | fast-forward push refused, `CatalogRefRaceError` | system |
| Edge case | Tag created by another run between read and push | create push refused, `CatalogRefRaceError`; a replay then reads it as `already-tagged` or `conflict` | system |
| Edge case | A built plugin manifest without a version | `PluginVersionMissingError` before any push | system |
| Edge case | Push and fetch through a redirect | the adapter reaches the redirected bare remote, never the named URL | system |
| Teardown | Remove the temp remote and the adapter's scratch repository | no `aidd-catalog-` directory left | system |

## Tasks to do

### `1)` Publication rules, pure

> The decisions the root script took, as tested domain functions.

1. `catalog-refs.ts`: tag `<tool>-v<x.y.z>`, stable branch `<tool>`; release version accepted only as `vMAJOR.MINOR.PATCH`, ordered with `shared/domain/plugin/semver.ts`.
2. `hosted-catalog-name.ts`: refuse a catalog whose `name` is not `FRAMEWORK_MARKETPLACE_NAME` (`contract/marketplace.ts`).
3. `publication-decision.ts`: `tagDecision(remote, tree, version)` returns `already-tagged`, `conflict`, or `tag`: parent is the stable tip when the release is newer, none (a root commit, as the root script did) when it is older or equal; `advanceDecision(remote, version)` returns `advance`, `stale`, `untagged-tip`, or `tag-missing`.
4. Errors in `contract/distribution.error.ts`, code and data only.

### `2)` A port to the distribution remote

> One interface, driven by the use cases only.

1. `ports/catalog-remote.ts` (`CatalogRemote`, the folder's tenth file; `contract/`, `application/`, `infrastructure/` already hold 10, hence the `publish/` subfolders): `readRefs({ remote, branch, tag })` (branch tip with the release tags on it, tag commit and tree), `stageTree({ remote, dir, parent, message })` returning commit and tree, `pushRef({ remote, commit, ref, mode: "create" | "fast-forward" })`.
2. `catalog-remote.fake.ts`: in-memory refs and content-hash trees; never re-implements a decision.
3. `catalog-remote.contract.ts` (`describeCatalogRemoteContract`): create refuses an existing ref; fast-forward refuses a non-descendant; equal directories stage equal trees; tags on the tip are read back. Run by `catalog-remote.contract.test.ts` on the fake and the real adapter.

### `3)` The git adapter

> Real git, explicit identity, no prompt, no machine state in tests.

1. `infrastructure/publish/git-catalog-remote-adapter.ts`: optional redirect `{ from, to }` applied as `-c url.<to>.insteadOf=<from>` on every call; scratch repository `mkdtemp(join(tmpdir(), "aidd-catalog-"))`, fetch of branches and `<tool>-v*` tags, `commit-tree` with `-c user.name=AIDD Release -c user.email=release@ai-driven-dev.fr -c commit.gpgsign=false`, `GIT_TERMINAL_PROMPT=0`, push without force; errors scrubbed of credentials as `GitCloner` does.
2. Production keeps the ambient git config, which holds the release credential helper; tests run it under `sandboxGitEnv`.
3. `sandboxGitEnv`, `git` and `initRepository` stay where they are, in `tests/shared/testing/git-sandbox.builder.ts` (telemetry uses them); the new `tests/contexts/distribution/testing/git-remote.builder.ts` imports them and adds a bare remote and a ref reader. Nothing moves.
4. Wire the adapter in `composition/contexts/distribution.ts`.

### `4)` Use cases

> Tag first, advance later, each one call per tool.

1. `TagCatalogRelease`: read the built catalog and each listed plugin's manifest through `FileReader` (paths in the request, from the tool profile), check the catalog name and that every manifest has a version, read refs, stage, decide, push the tag in `create` mode; result `tagged` or `already-tagged`, with the `{ plugin, version }` list verification expects. Tested over a build of the repository too (every plugin has a version).
2. `AdvanceStableCatalog`: read refs, decide, push the tag's own commit to the branch in `fast-forward` mode; result `advanced` or `stale`. Branch and tag then name one commit, so the install proven at the tag holds for the branch.
3. `contract/publish/catalog-publication.ts`: requests and results.
4. Glossary: version tag, stable branch, hosted catalog, stale release.

### `5)` Plants and mutation

1. Plant per guard, each reddening only its test: accept a manifest without version; ignore the redirect; `>` to `>=` in the stale rule; skip the tree comparison; drop the untagged-tip refusal; rename instead of refusing the catalog name; accept a pre-release; push the branch in `create` mode; force the tag push.
2. `pnpm test:mutation:distribution`; kill survivors on `domain/publish/` and `application/publish/`.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | every decision row of the test scope holds at unit level |
| 2 | the contract suite passes on the fake and on real git |
| 3 | the real arm reads no machine git config; a failed push leaves no ref |
| 4 | replay, conflict, stale and untagged cases end with the expected refs on a real bare remote; after `advanced`, branch tip equals the tag commit |
| 5 | each plant reddens its own test only; no surviving mutant on the new files |
