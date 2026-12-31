# 04 - Prove

Show that each passing test fails when its behavior breaks.

## Input

The passing tests written in this run.

## Process

1. Take the next passing test.
   - None left: go to step 7.
   - It cannot run here in seconds, such as an end-to-end test or one needing a remote service: record it `unproven` with the reason, and take the next.
2. Copy the source file holding its behavior outside the project.
3. Break that behavior alone in the source file, the code still running: drop a branch, invert a condition, or return the input unchanged.
4. Run that test alone.
5. Restore the file from the copy, and compare both until they are identical.
   - The test failed on anything but its assertion: go back to step 2 with a smaller break.
   - The test passed: strengthen it, and go back to step 2.
   - It passed again once strengthened: record it `unproven` with the break tried.
6. Go back to step 1.
7. Run the scope's tests.
8. Reply with [test-report.md](../assets/test-report.md) filled.

## Output

The filled report.

## Rules

- Restore from the copy, never with git, which would drop uncommitted work.
