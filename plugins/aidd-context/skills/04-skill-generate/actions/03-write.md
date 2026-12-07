# 03 - Write

Write the skill tree from the plan.

## Input

The confirmed plan and target.

## Process

1. Run [scaffold-skill.cjs](../scripts/scaffold-skill.cjs) on the source of [tool-write.md](../references/tool-write.md) with plan JSON on stdin (`-`), without a plan file.
   - No SKILL.md or action file missing: skip this step.
2. Write each file the plan lists in the source, at its place in [skill-tree.md](../references/skill-tree.md), per [skill-authoring.md](../references/skill-authoring.md).
   - Existing file: edit it in place.
3. Run the writer of [tool-write.md](../references/tool-write.md) without `--plan`.
   - Planned `update`: add `--force`.
   - Contract findings: fix the source and run the writer again, and after 3 passes stop and show what is left.
   - Any other non-zero exit: quote the writer's output, then stop.
4. Read [validate](04-validate.md).

## Output

The skill tree at each target, and the writer's list of files.

## Rules

- Write only relative paths inside the workspace, outside the plugin install directory, under the source, and stop on any other path.
- Leave each other target root to the writer, never edit a copy by hand.
