---
status: pending
---

# Instruction: The release and its rehearsal call the CLI; the root scripts are deleted

## Architecture projection

> Tree of the final files from the project root, each folder ending in `/`. ✅ create · ✏️ modify · ❌ delete

```txt
.
├── .github/
│   ├── actions/
│   │   └── marketplace-token/
│   │       └── action.yml ✏️
│   ├── marketplace-clients/
│   │   └── package.json ✅
│   └── workflows/
│       ├── ci.yml ✏️
│       └── marketplace-dry-run.yml ✏️
└── scripts/
    ├── __tests__/
    │   ├── host-plugins.test.js ❌
    │   ├── marketplace-tools.test.js ❌
    │   ├── publish-marketplace-workflow.test.js ❌
    │   ├── publish-marketplace.test.js ❌
    │   ├── sync-generated-docs.test.js ✏️
    │   └── verify-marketplace.test.js ❌
    ├── check-hosts.cjs ✏️
    ├── lib/
    │   └── host-plugins.cjs ❌
    ├── marketplace-distribution.json ❌
    ├── marketplace-tools.cjs ❌
    ├── publish-marketplace.cjs ❌
    ├── release-recap.js ✏️
    ├── sync-generated-docs.mjs ✏️
    └── verify-marketplace.cjs ❌
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | Pull request touching `cli/src/**`, the workflows or `.github/marketplace-clients/**` | rehearsal workflow starts | system |
| Happy path | Rehearsal runs `git init --bare` in `$RUNNER_TEMP`, installs the pinned clients, runs `aidd marketplace publish --release v0.0.1 --remote <distribution URL> --redirect <bare>` | job green; the log names each hosted tool verified; the distribution repository is never contacted | system |
| Happy path | Release with `AIDD_PUBLISH_MARKETPLACES=true` | one job checks out the release tag, builds the CLI, runs `aidd marketplace publish --release <tag> --remote <distribution URL>` | system |
| Edge case | One tool fails at release | job red, the other tools published, the recap line "Hosted marketplaces" failed, the log names the tool | system |
| Edge case | `AIDD_PUBLISH_MARKETPLACES` unset | no publication job | system |
| Teardown | Runner discarded | nothing persists | system |

## Tasks to do

### `1)` Release job calls the CLI

> No publication rule left in YAML.

1. `ci.yml`: drop `marketplace-tools`; `publish-marketplace` becomes one job (needs `release-please`, `publish-release`), checks out the release tag, builds the CLI, installs `.github/marketplace-clients/`, puts its `node_modules/.bin` on `PATH`, `gh auth setup-git` with the App token, runs `node cli/dist/cli.js marketplace publish --release "$TAG" --remote "https://github.com/$OWNER/$REPO.git"` with `OWNER` and `REPO` from the token action's outputs. No ZIP download.
2. `release-recap` `needs` and `scripts/release-recap.js` `STEPS`: drop `marketplace-tools`.

### `2)` Rehearsal calls the CLI

1. `marketplace-dry-run.yml`: same provisioning; `git init --bare "$RUNNER_TEMP/marketplace.git"`; then `marketplace publish --release v0.0.1 --remote "https://github.com/$OWNER/$REPO.git" --redirect "$RUNNER_TEMP/marketplace.git"`. The workflow owns the throwaway remote; the CLI only receives it. It is a required check, so it drops its `paths:` filter and runs on every pull request: a `changes` job decides in bash whether a rehearsed path changed (`cli/src/contexts/distribution/**`, `cli/src/contexts/host-registration/**`, `.github/marketplace-clients/**`, the workflow itself), and the rehearsal job passes without host work when none did. The token reach check stays on `workflow_dispatch`.

### `3)` Client pins and token action

1. `.github/marketplace-clients/package.json`: private, exact versions of `@anthropic-ai/claude-code`, `@openai/codex`, `@github/copilot` (today's pins), with an npm entry in `.github/dependabot.yml` for that directory.
2. `.github/rulesets/next.json` and `main.json`: add the rehearsal job to the required status checks.
3. `marketplace-token/action.yml`: owner and repo as inputs with defaults `ai-driven-dev` and `marketplaces`, exposed as outputs; no file read. The one place the distribution URL is written.

### `4)` Delete the root scripts

1. Delete the scripts and tests of the projection.
2. `check-hosts.cjs`: restore its `origin/next` content (inline `json` and list reads).
3. `sync-generated-docs.mjs`: the "Hosted catalog" column reads `hostedCatalog` from the tool-support record; its test fixture follows.
4. `grep -rn "marketplace-tools\|publish-marketplace\|verify-marketplace\|host-plugins.cjs\|marketplace-distribution" .` returns only the task documents.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | workflow YAML validates; the job's only publication step is the CLI call |
| 2 | the rehearsal is green on the pull request with the real pinned clients and pushes nothing outside `$RUNNER_TEMP` |
| 3 | the token action reads no repository file; the URL appears in no CLI source |
| 4 | scripts suite green under the wrapper; `sync-generated-docs` reports COMPATIBILITY in sync |
