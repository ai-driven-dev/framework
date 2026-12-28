# 03 - Finalize

Close the plan.

## Input

The plan, every phase `done`.

## Process

1. Prove the files changed since the last phase closed:
   - some: run the project's agent checks on them, starting the runtime when needed;
   - none: reuse the phase results.
2. If one fails, fix it and go back to step 1, and if it needs a human or another scope, stop at once and follow [stop](../references/stop.md).
3. Append a run to `run.md` beside the plan, from the [run template](../assets/run-template.md).
4. Mark the plan `implemented`.
5. Commit the plan with `run.md`, unless the project's [commit strategy](../references/commits.md) says otherwise.
6. Run this skill's `scripts/validate-implement.cjs` on the feature folder written, fix each finding and validate again, and after 3 passes stop and show what is left.
7. Run `git status` and list the uncommitted files.

## Output

The plan `implemented`, the run appended, and a reply with the branch, the uncommitted files, and what the run left undone.
