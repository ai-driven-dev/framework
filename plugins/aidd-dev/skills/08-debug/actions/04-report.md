# 04 - Report

Keep the confirmed cause in the task folder.

## Input

The confirmed root cause, its evidence, and the task folder when the caller names one.

## Process

1. Remove every temporary log or probe: no product code stays changed.
2. Fill the [debug template](../assets/debug-template.md) as `debug.md` in the task folder, else in the feature folder `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<feature-slug>/`, reused when one exists.
3. Run `scripts/validate-debug.cjs`, next to the loaded `SKILL.md`, on it, fix each finding and validate again, and after 3 passes stop and show what is left.

## Output

The path of `debug.md`.
