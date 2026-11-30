# 01 - Test
Identify untested behaviors in the target, then write and iterate tests until they pass.

## Input
The scope to cover, a feature, module, or file glob, from the arguments.

## Process
1. Enumerate the behaviors in the target area that no test covers, or that only tests failing a [quality criterion](../references/quality-criteria.md) cover, reasoning from the existing tests.
2. Score each behavior from 0, not needed, to 5, critical core flow.
3. Show a minimal bullet list of the behaviors with their scores, grouped by section and prioritized by score and impact, with `missing seam at <dependency>` beside each behavior a missing seam blocks.
4. Wait for the user's approval of the list and its scores before writing any test.
   - Declined behavior: record it as `pending` with a one-line reason.
   - Missing seam the user agrees to: record it as `pending` with that reason, leaving the design change to its owner.
   - Missing seam the user disputes: use the seam they name.
5. Write the test for the highest-priority remaining behavior, or rewrite its test that fails a quality criterion, applying current testing practices and project conventions.
6. Run the test.
   - Failure: analyze it, improve the test, and repeat this step.
7. Check the passing test against each of the [quality criteria](../references/quality-criteria.md), improve it, and go back to step 6 until it meets them all.
8. Record the test's file path and its effectiveness check, `run`, or `reasoned` with its reason.
9. Go back to step 5 until every approved behavior has a test or a `pending` entry.
10. Check that every approved behavior has a passing test with its file path and the effectiveness check its score requires, and that each one skipped or blocked by a missing seam has a `pending` entry, fixing each gap and repeating this step until it passes.

## Output
The behaviors found, each with its passing test's file path and effectiveness check or a `pending` entry with its reason, any deviation from a criterion noted beside its test, and each existing test it rewrote.

## Rules
- Follow the project's testing commands, frameworks and [conventions](../references/quality-criteria.md) where one conflicts with a quality criterion, and note the deviation beside the test.
- Never install a dependency to meet the quality criteria.
