# 02 - Specify

Write each test from its stated expectation.

## Input

The approved behaviors whose expectation has a source.

## Process

1. Write the next behavior's test from its expected result, per [quality-criteria.md](../references/quality-criteria.md).
   - A poor test already covers it: rewrite that one.
   - A dependency it must replace has no seam: record it as not tested, and go to step 3.
2. Run that test alone.
   - Passes: keep it for the proof.
   - Fails on its assertion, and the user or the plan says the behavior is still to be written: record it `red`, which is its proof.
   - Fails because the file or function does not exist yet: record it `waiting for the code`, which proves nothing.
   - Fails on its assertion otherwise: record the bug, and leave the test failing.
   - Fails for its own setup: fix the test and run it again.
3. Go back to step 1 until every behavior is recorded.
4. Read [prove](04-prove.md).
   - An approved behavior has no source: read [characterize](03-characterize.md) first.

## Output

One test per behavior, passing, failing or `waiting for the code`, and each behavior not tested.

## Rules

- Never change an expected result to match the code.
