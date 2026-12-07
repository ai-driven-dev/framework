# 04 - Validate

Check the written skill and report.

## Input

The files written and the write commands used.

## Process

1. List each written file's breaches of [skill-authoring.md](../references/skill-authoring.md), compared with the rules and with the skill's other files and scripts.
   - For each transversal rule, cite the actions whose behavior would change without it.
   - Intermediate plan file created: list a breach of [write](03-write.md).
   - A breach in a file the plan does not list: add it to the plan and confirm it with the user.
2. Find each kept item and each change in the written files with its `file:line`.
   - Unconfirmed addition: list it as a breach.
3. Fix each breach in the source, run the writer again, and repeat from step 1 until the list is empty.
   - Fix declined or impossible: report the blocker and stop.
4. Propose a trial per [runtime-validation.md](../references/runtime-validation.md), then end the turn and wait for the user's own answer.
   - Declined, no subagent, or running in a subagent: go to step 6, runtime unverified.
5. Run the approved trial in a subagent and inspect its evidence.
   - Failure: fix the source, run the writer again, and repeat from step 1.
   - Trial scope changed: propose it again first.
6. Report the findings and the runtime status, even when clean.

## Output

The report: each written file's breaches and fixes, and the trial evidence or why runtime is unverified.

## Rules

- Name each breach by what its rule asks, its id and its `file:line`.
- Report a clean file in one line.
