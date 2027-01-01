# 03 - Conclude

Produce the approved plan.

## Input

The explored source.

## Process

1. Split the work into phases, each shipping and verifying on its own, the first one a safety net when the findings say so.
   - A phase depends on each earlier phase it builds on or shares files with: `Depends on` is the order phases built in parallel merge in.
2. Give each module and each impact to the phase that owns it, losing none.
3. Write the feature folder in the project's `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<feature-slug>/`, or in the source's own folder:
   - `plan.md` from the [plan template](../assets/plan-template.md).
   - One `phase-<n>.md` per phase from the [phase template](../assets/phase-template.md).
4. From the project root, run this skill's `scripts/validate-plan.cjs` on the feature folder written, fix each finding and validate again, and after 3 passes stop and show what is left.
5. Have a read-only subagent, independent of its author, check the plan against [plan-checks](../references/plan-checks.md), once.
6. Reply with only the folder path, the ✗ lines, and "Approve, correct, or explore more?".
7. On "explore more", read [explore](02-explore.md).

## Output

The feature folder with `plan.md` and its phase files, then the ✗ lines.
