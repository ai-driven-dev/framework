# 01 - Assert

Assert the work against its coding assertions.

## Input

The work, and its task folder if any.

## Process

1. Pick the assertions the work concerns:
   - from `aidd_docs/memory/coding-assertions.md`, its `Agent` rows, reading the `Hooks` and `CI` results, never rerunning them;
   - else the narrowest project checks covering the work;
   - none: stop and say so.
2. Run them:
   - in parallel when you can;
   - each command exactly as written, its flags included;
   - each to its end, with the longest timeout;
   - each result read from its own run alone, its exit code unpiped;
   - a result from an earlier head kept only when nothing that check covers changed since;
   - a failure recorded, never fixed.
3. Fill a round from the [assert template](../assets/assert-template.md).
4. Keep the round:
   - with a task folder: append it to its `assert.md`;
   - without one, ask whether to keep it in a file:
     - yes, naming a task folder: append it there;
     - yes, naming none: append it to the work's feature folder, `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<feature-slug>/`, reused when one exists;
     - no: the reply holds it.
   - File written: run `scripts/validate-assert.cjs`, next to the loaded `SKILL.md`, on it, fix each finding and validate again, and after 3 passes stop and show what is left.

## Output

The verdict and its round, with the report path when written.
