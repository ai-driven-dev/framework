# 03 - Finalize

Close the plan.

## Input

The plan, every phase `done`.

## Process

1. Prove every changed file:
   - a file changed since the last phase closed: run the agent checks of `aidd_docs/memory/coding-assertions.md`, else the narrowest checks, on those files, starting the runtime when needed;
   - none: reuse the phase results.
2. If one fails, fix it and go back to step 1. If it needs a human or another scope, stop at once: follow [stop](../references/stop.md).
3. Append a run to `run.md` beside the plan, from the [run template](../assets/run-template.md).
4. Mark the plan `implemented`.
5. Commit the plan with `run.md`, unless the project's [commit strategy](../references/commits.md) says otherwise.
6. Run this skill's `scripts/validate-implement.cjs` on the feature folder written, fix each finding and validate again, and after 3 passes stop and show what is left.
7. Run `git status` and list the uncommitted files.

## Output

The plan `implemented`, the run appended, and a reply with the branch, the uncommitted files, and what the run left undone.
