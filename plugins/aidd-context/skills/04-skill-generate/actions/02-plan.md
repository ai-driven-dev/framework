# 02 - Plan

Break the skill into actions, one job each.

## Input

The request and its source: the confirmed frame, or the existing skill.

## Process

1. List each file to write, in the shape of [skill-tree.md](../references/skill-tree.md), with its changes: the requested ones and the [skill-authoring.md](../references/skill-authoring.md) breaches it fixes.
   - Nothing to change: say so and stop.
2. List the existing skill's content to keep, with its file.
   - Changed by the request: list it as a change instead.
3. List each fact of the source the rules leave no home.
4. List each addition beyond the source and the request.
5. Merge two actions that share most logic.
6. Take each target from the confirmed frame.
   - Existing skill: list the files the writer of [writer.md](../references/writer.md) would change with `--plan`.
7. For each target, ask the user one question per frontmatter field the plan needs beyond `name` and `description`, read from its official source.
8. Fill [skill-plan.md](../assets/skill-plan.md), then end the turn and wait for the user's own answer.
9. Read [write](03-write.md).

## Output

The confirmed plan.

## Rules

- Count only an answer given after the plan as its approval.
