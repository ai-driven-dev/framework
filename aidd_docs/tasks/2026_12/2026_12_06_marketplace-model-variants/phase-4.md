---
status: pending
---

# Instruction: The rehearsal publishes the variants and checks their agents carry `model`

## Architecture projection

```txt
.
├── .github/
│   └── workflows/
│       └── marketplace-dry-run.yml ✏️
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | pull request touching `cli/src/contexts/tools/` | `rehearse=true` | system |
| Happy path | rehearsal publishes `v0.0.1` to the throwaway bare remote | tags `claude-models-v0.0.1`, `codex-models-v0.0.1` exist; every role agent in them has `model` | system |
| Edge case | a variant agent without `model` | the step fails naming the file | system |

## Tasks to do

### `1)` Assert the variants in the throwaway remote

> The rehearsal proves what a user installs, end to end, with the real hosts.

1. After the publish step, for each `<tool>-models-v0.0.1` tag: `git archive` it into `$RUNNER_TEMP`, and fail when an `explorer`, `executor`, `validator` or `reviewer` agent file has no `model`.
2. Prove it red once: run the step on a branch where `marketplaceBuildOf` drops the provider; revert.
3. Sandboxed Codex check: isolated `HOME` and `CODEX_HOME`, add `codex-models` from a local smart-HTTP copy of the throwaway remote, install `aidd-orchestrator`, read the installed reviewer agent file for `model`, delete any chat created. Red: codex loses `hostedVariant`.
4. Run the workflow on the PR 1 draft (pull request event) and once by `workflow_dispatch`; link the green runs in the PR.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | The rehearsal is green on PR 1 and red on the provider-dropping commit; the Codex installed agent carries `model` |
