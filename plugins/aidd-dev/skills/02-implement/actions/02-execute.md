# 02 - Execute

Build one phase at a time.

## Input

The prepared plan.

## Process

1. Run this skill's `scripts/validate-implement.cjs` with node on the feature folder. Its NEXT line says what follows: take a phase (step 2), build the next task or close the phase (step 3), or read [finalize](03-finalize.md).
2. Mark the phase `in-progress`, uncommitted. Read its `phase-<n>.md`.
3. Build the next task against its `Test Scope` rows and the project's documented architecture, in the plan's order.
4. Prove each of its rows as its actor observes it, through the agent checks of `aidd_docs/memory/coding-assertions.md`, else the narrowest checks, on the files the task touched.
5. If a check fails, fix it and re-run only that check. If the same failure returns, or it needs a human, another scope or a missing input, stop at once: follow [stop](../references/stop.md).
6. If this was the phase's last task, also run the agent checks on the phase's changed files, prove the plan's `Regression` rows guarded in this phase, fix what fails, and mark the phase `done`, not the plan.
7. Commit the task with its code, tests and docs, unless the project's [commit strategy](../references/commits.md) says otherwise.
8. Go back to step 1.

## Output

Every phase `done`, and the script reporting no finding.
