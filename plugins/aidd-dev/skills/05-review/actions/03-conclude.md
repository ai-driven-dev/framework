# 03 - Conclude

Judge the round and keep it.

## Input

The findings, the limits, the criteria, the task folder if any, and what the user keeps as it is.

## Process

1. Move to Accepted each finding, limit or unmet criterion the user keeps as it is, said now or in the Accepted lines of an earlier round, the only ones to use there.
   - A criterion it goes against: take it out of Criteria, and report no gap with the plan for it.
   - Trace each kept point again through today's code: a harm the user did not name, even on the same line, is a finding.
   - Its code changed, and the user's reason still holds: keep it under Accepted.
2. Set the verdict per the [rubric](../references/rubric.md), on what is not under Accepted.
3. Fill a round from the [review template](../assets/review-template.md).
4. Append the round to the `review.md` of the task folder named, else of the plan's.
   - Neither: ask whether to keep it in a file.
     - yes: in the work's feature folder, `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<feature-slug>/`.
     - no: the reply holds it.
5. Read the round back against the template, fix each gap, and repeat until it matches.
   - File written: run `scripts/validate-review.cjs`, next to the loaded `SKILL.md`, on it, fix each finding and validate again, and after 3 passes stop and show what is left.
6. The user answers that a point stays as it is: move it to Accepted in the last round, set that round's verdict again, and go back to step 5.

## Output

The verdict and its round, with the report path when written.
