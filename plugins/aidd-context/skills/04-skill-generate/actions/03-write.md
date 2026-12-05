# 03 - Write

Write the skill tree from the plan.

## Input

The confirmed plan and target.

## Process

1. Run the preview again per [tool-write.md](../references/tool-write.md).
   - Changed since approval: read [plan](02-plan.md).
2. Run [scaffold-skill.cjs](../scripts/scaffold-skill.cjs) with the approved action graph on stdin for missing files.
3. Fill or edit each planned file per [skill-tree.md](../references/skill-tree.md) and [skill-authoring.md](../references/skill-authoring.md).
4. Copy the portable tree to each other distinct target.
   - Existing `SKILL.md`: edit it in place.
5. Apply any approved native request per [tool-write.md](../references/tool-write.md).
6. Read [validate](04-validate.md).

## Output

The skill tree at each target, and the list of files written.

## Rules

- Write only relative paths inside the workspace, outside the plugin install directory, under the target, and stop on any other path.
