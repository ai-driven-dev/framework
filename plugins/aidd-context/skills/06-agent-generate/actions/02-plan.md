# 02 - Plan

Check the agent, plan its files and get them approved.

## Input

The draft, name and targets.

## Process

1. Shape the draft on [agent-template.md](../assets/agent-template.md).
2. Check it against [agent-authoring.md](../references/agent-authoring.md), and fix each breach.
3. Write the draft's fields and body to the request per [writer.md](../references/writer.md).
4. Run the writer with `--plan` per [writer.md](../references/writer.md).
   - Contract findings: fix the draft, then run it again.
5. Fill [agent-plan.md](../assets/agent-plan.md).
6. End the turn and wait for the user's own answer.
   - Revision: apply it, then repeat from step 2.
   - Cancel: stop, cancelled.
7. Read [write](03-write.md) once approved.

## Output

The approved draft, request and paths.

## Rules

- Write nothing in the project.
- Count only an answer given after the plan as its approval.
