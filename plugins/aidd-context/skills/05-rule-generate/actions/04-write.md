# 04 - Write

Write the approved rule.

## Input

The approved request, paths and conflicts.

## Process

1. Run the writer per [writer.md](../references/writer.md) with the plan's options, without `--plan`.
   - Planned conflicts: add `--force`.
   - Non-zero exit: quote the writer's output, then stop.
2. Run `$validator` per [writer.md](../references/writer.md) on each `aidd_docs/rules/` source written.
   - Finding: fix the request, never a source or copy by hand, rerun the writer with `--force`, and validate again.
   - Findings left after 3 passes: show them, then stop.
   - Exit 2: quote the output, then stop.
   - Fix that changes approved content: show the diff to the user before rerunning the writer.
   - Writer refusal on the rerun: quote it, then stop.
3. Fill [rule-report.md](../assets/rule-report.md).
4. Remove of a rename or host drop: read [draft](02-draft.md) to add the rule from the removed source.

## Output

The files written.

## Rules

- Leave rule sources and copies to the writer, never edit one by hand.
