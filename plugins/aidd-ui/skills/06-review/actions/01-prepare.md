# 01 - Prepare

Settle what the user reviews.

## Input

The request.

## Process

1. Find the engine per [engine](../references/engine.md).
   - If it is missing, stop and say so.
2. Read `aidd_docs/ui/`, then name the [case](../references/cases.md).
3. If `aidd_docs/ui/system.md` is missing, stop and say its colours, type and spacing come first.
4. If a brand or system lacks `status` or `version`, add `status: proposed` and `version: 1` to its front matter.
5. Take the records the request names.
   - Else take each `proposed` one the showcase lists to review.
   - If there is none, stop and say so.
6. Take the task folder per [engine](../references/engine.md).
7. Read [propose](02-propose.md).

## Output

The case, the engine, the task folder and the records to review.
