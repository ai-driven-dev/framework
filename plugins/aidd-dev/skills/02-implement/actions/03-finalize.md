# 03 - Finalize

Close the plan.

## Input

The plan, every phase `done`.

## Process

1. Run the plan's validation commands and the narrowest tests that reach the change, starting the runtime when needed, and whole suites or full gates only where the project's memory asks for them (the push hook and CI run the rest).
2. If one fails, fix it and go back to step 1. If it needs a human or another scope, stop at once: follow [stop](../references/stop.md).
3. Append a run to `run.md` beside the plan, from the [run template](../assets/run-template.md).
4. Mark the plan `implemented`.
5. Commit the plan with `run.md`, unless the project's [commit strategy](../references/commits.md) says otherwise.
6. Run this skill's `scripts/validate-implement.cjs` on the feature folder written, fix each finding and validate again, and after 3 passes stop and show what is left.
7. Run `git status` and list the uncommitted files.

## Output

The plan `implemented`, the run appended, and a reply with the branch, the uncommitted files, and what the run left undone.
