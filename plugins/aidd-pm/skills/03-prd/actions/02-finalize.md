# 02 - Finalize

Save the approved PRD.

## Input

One approved PRD draft.

## Output

The saved PRD, or no change if not written.

## Process

1. **Save.** Write to `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>-<feature_name>-prd.md`, creating the month directory when missing.
2. **Verify.** Read the saved PRD back and report what changed.
   - Run `scripts/validate-prd.cjs`, next to the loaded `SKILL.md`, on each file written, fix each finding and validate again, and after 3 passes stop and show what is left.
     - Exit 2: quote the output, then stop.
     - Fix that changes approved content: show the diff to the user before rewriting.

## Test

| Case | Pass |
| --- | --- |
| Save succeeds | the PRD file exists on disk |
| Save reported | identity and verification result |
| No write happened | the result states that no persisted change occurred |
