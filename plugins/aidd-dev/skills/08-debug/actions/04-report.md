# 04 - Report

Keep the confirmed cause in the task folder.

## Input

The confirmed root cause, its evidence, and the task folder.

## Process

1. Remove every temporary log or probe: no product code stays changed.
2. Fill the [debug template](../assets/debug-template.md) as `debug.md` in the task folder.
3. Run `scripts/validate-debug.cjs`, next to the loaded `SKILL.md`, on it, fix each finding and validate again, and after 3 passes stop and show what is left.

## Output

The path of `debug.md`.
