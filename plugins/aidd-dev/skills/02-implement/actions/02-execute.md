# 02 - Execute

Build one phase at a time.

## Input

The prepared plan.

## Process

1. Run this skill's `scripts/validate-implement.cjs` with node on the feature folder, and follow its NEXT line:
   - a phase to take: step 2;
   - a task to build or a phase to close: step 3;
   - nothing left: read [finalize](03-finalize.md).
2. Mark the phase `in-progress`, uncommitted, and read its `phase-<n>.md`.
3. Build the next task against the plan's behaviours and the project's documented architecture, in the plan's order.
   - A task that breaks a project rule: build it only when the plan's Decisions approve that exception, else stop with `replan needed` as [stop](../references/stop.md) says.
4. Prove each behaviour with the project's agent checks, else the narrowest checks covering it.
5. If a check fails, fix it and re-run only that check, and if the same failure returns, or the fix needs a human or another scope, stop at once and follow [stop](../references/stop.md).
6. If this was the phase's last task, also run the project's agent checks on the phase, prove its regression rows, fix what fails, and mark the phase `done`, not the plan.
7. Commit the task with its code, tests and docs, unless the project's [commit strategy](../references/commits.md) says otherwise.
8. Go back to step 1, which reads [finalize](03-finalize.md) once every phase is done.

## Output

Every phase `done`, and the script reporting no finding.
