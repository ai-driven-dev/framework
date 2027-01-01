# 02 - Execute

Build one phase.

## Input

The prepared plan.

## Process

1. Run this skill's `scripts/validate-implement.cjs` with node on the feature folder:
   - this run's phase is done and others are left: stop and name them;
   - the brief names a phase still pending: step 2 on it, whatever its dependencies, building against what the plan says they provide;
   - else a phase to take on its NEXT line: step 2;
   - else a task to build or a phase to close: step 3;
   - else nothing left: read [finalize](03-finalize.md).
2. Mark the phase `in-progress`, uncommitted, and read its `phase-<n>.md`.
3. Build the next task against the plan's behaviours and the project's documented architecture, in the plan's order.
   - A task breaking a project rule the plan's Decisions do not approve: [stop](../references/stop.md).
4. Run only the tests the change touches (changed test files and the tests covering changed files), never the full suite: CI runs it.
5. If a check fails, fix it and re-run only that check, and if the same failure returns, or the fix needs a human or another scope, stop at once and follow [stop](../references/stop.md).
6. If this was the phase's last task, prove its regression rows, fix what fails, and mark the phase `done`, not the plan.
7. Commit the task with its code, tests and docs, unless the project's [commit strategy](../references/commits.md) says otherwise.
8. Go back to step 1, which reads [finalize](03-finalize.md) once every phase is done.

## Output

The phase `done`, the phases left named or the plan finalized, and the script reporting no finding.
