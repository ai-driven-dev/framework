# 04 - Return the diagnosis

## Input

The investigation, its confirmed cause or blocker, and any task folder supplied by the caller.

## Process

1. Confirm that temporary probes were removed.
2. Fill [debug-template.md](../assets/debug-template.md) from the observations.
   - No hypotheses evaluated: record the blocker.
   - No broader investigation: omit that section.
3. Keep the report in the agreed location.
   - Task folder without debug.md: write round 1 there.
   - Reopened diagnosis: append a round to the existing debug.md.
   - No task folder: return the report inline.
4. Run `node <skill-folder>/scripts/validate-debug.cjs <debug.md>` from the project when a file was written.
   - Finding: fix the report and repeat the validation.
   - Repeated finding without a way to resolve it: report the persistence blocker with the diagnosis.

## Output

A confirmed or blocked diagnosis with its evidence and the report path when persisted.
