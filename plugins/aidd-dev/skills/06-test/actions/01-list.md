# 01 - List

List what is untested and what states each expected result, then settle it with the user.

## Input

The scope: a feature, module, file or function, and any criteria, ticket or plan for it.

## Process

1. List the behaviors of the scope that no test covers, or whose test breaks a [quality criterion](../references/quality-criteria.md).
   - None: say so and stop.
2. Give each behavior the kind of test the project already uses for that sort of behavior.
   - It has none: take the cheapest kind that would fail if the behavior broke.
   - It holds for any input: test it on many generated inputs, not on a few examples.
3. Search the whole project, outside the code and its tests, for the scope's name, and read each document found: a criterion, ticket, plan, document or the user's words states the expected result.
   - The code does something else: keep what the source states.
   - The source can be read two ways: take one, and ask.
   - Only the code states it: write `none`.
4. Reply with [test-list.md](../assets/test-list.md) filled, then end the turn and wait for the user's own answer.
   - Only if the user said not to ask, or this runs in a subagent: take the list as approved, add no dependency or kind of test, and go on.
5. Apply the answer to the list.
   - Expected result given by the user: the user becomes its source.
   - Behavior dropped: keep its reason for the report.
   - None left: say so and stop.
6. Read [specify](02-specify.md).
   - No behavior has a source: read [characterize](03-characterize.md) instead.

## Output

The approved list, each behavior with its kind of test, expected result and source.
