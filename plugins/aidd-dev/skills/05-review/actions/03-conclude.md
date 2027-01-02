# 03 - Conclude

Judge the round and keep it.

## Input

The findings, the limits, the criteria, the task folder if any, and what the user keeps.

## Process

1. Move to Accepted only what the user keeps, said now or listed under Accepted in an earlier round.
   - Trace it again: a harm the user did not name is a finding too.
   - Its code changed: still accepted.
   - A criterion or plan it contradicts: no gap to report.
2. Set the verdict per the [rubric](../references/rubric.md), Accepted left out.
3. Fill a round from the [review template](../assets/review-template.md).
4. Append the round to the `review.md` of the task folder named, else of the plan's.
   - Neither: ask whether to keep it in a file.
     - yes: in the work's feature folder, `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<feature-slug>/`.
     - no: the reply holds it.
5. Read the round back against the template, fix each gap, and repeat until it matches.
   - File written: run `scripts/validate-review.cjs`, next to the loaded `SKILL.md`, on it, fix each finding and validate again, and after 3 passes stop and show what is left.
6. The user keeps a point: move only that one to Accepted in the last round, and redo its verdict.

## Output

The verdict and its round, with the report path when written.
