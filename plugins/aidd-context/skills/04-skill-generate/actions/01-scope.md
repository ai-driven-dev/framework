# 01 - Scope

Frame a new skill before any file is touched.

## Input

A request for a skill that does not exist yet.

## Process

1. Detect the installed hosts with the writer's `--detect` per [writer.md](../references/writer.md).
   - Empty list: confirm the host with the user.
2. Fill [scope-frame.md](../assets/scope-frame.md).
3. Check the name per [naming.md](../references/naming.md).
4. State any overlap with an installed skill, read from their descriptions, or that none was found.
5. Present the frame, then end the turn and wait for the user's own answer.
6. Read [plan](02-plan.md).

## Output

The confirmed frame.

## Rules

- Write no file.
- Ask one question at a time, only for a field you cannot propose.
