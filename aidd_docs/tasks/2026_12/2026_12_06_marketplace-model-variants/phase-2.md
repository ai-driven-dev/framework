---
status: pending
---

# Instruction: Distribution serves a variant on its own branch and tag family

## Architecture projection

```txt
.
├── cli/
│   ├── src/
│   │   └── contexts/
│   │       └── distribution/
│   │           ├── application/
│   │           │   └── publish/
│   │           │       ├── advance-stable-catalog.use-case.ts ✏️
│   │           │       └── tag-catalog-release.use-case.ts ✏️
│   │           ├── contract/
│   │           │   └── publish/
│   │           │       ├── advance-stable-catalog.ts ✏️
│   │           │       └── tag-catalog-release.ts ✏️
│   │           └── domain/
│   │               └── publish/
│   │                   └── catalog-refs.ts ✏️
│   └── tests/
│       └── contexts/
│           └── distribution/
│               ├── application/
│               │   └── publish/
│               │       ├── advance-stable-catalog.use-case.unit.test.ts ✏️
│               │       ├── publish-catalog.integration.test.ts ✏️
│               │       └── tag-catalog-release.use-case.unit.test.ts ✏️
│               └── domain/
│                   └── publish/
│                       └── catalog-refs.unit.test.ts ✏️
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | bare remote from the distribution testing kit, hermetic git identity | empty remote | system |
| Happy path | tag and advance `claude` then `claude` with `variant: "models"` at one release | branches `claude` and `claude-models`, tags `claude-v1.0.0` and `claude-models-v1.0.0` | system |
| Edge case | stable tip of `claude` tagged `claude-models-v1.0.0` only | `stableVersionOf("claude")` reads none | system |
| Edge case | stable tip of `claude-models` tagged `claude-v1.0.0` only | `stableVersionOf("claude-models")` reads none | system |
| Edge case | read refs of `claude` with `claude-models-v1.0.0` on the remote | the `claude-v*` fetch leaves it out |
| Edge case | variant catalog named other than `aidd-framework` | refused before any push | system |
| Teardown | session disposed | scratch repository removed | system |

## Tasks to do

### `1)` Channel naming

> One rule names the branch and tag family of a catalog.

1. Red: `catalog-refs.unit`: `catalogChannel("claude")` is `claude`, with `"models"` is `claude-models`; `stableVersionOf` both ways above.
2. Add `catalogChannel(tool, variant?)` beside `releaseTagName`.

### `2)` Tag and advance a variant

> The requests take `variant?: "models"`; the use cases read and push the channel's refs.

1. Red: unit tests of both use cases with `variant`; the integration test publishes default and variant on one real bare remote and advances each independently.
2. Add the field to both contracts; compute the channel once at the top of each use case.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | Mutation: drop the `isReleaseVersion` filter in `stableVersionOf`, the both-ways case goes red |
| 2 | Mutation: use `tool` instead of the channel for the branch in `AdvanceStableCatalog`, the integration test goes red; the name guard still refuses a variant named otherwise |
