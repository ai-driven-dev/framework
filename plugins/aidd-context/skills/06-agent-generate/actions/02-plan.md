# 02 - Plan

Check the agent, plan its files and get them approved.

## Input

The draft, name and targets.

## Process

1. Shape the draft on [agent-template.md](../assets/agent-template.md).
   - Front matter keys: request fields.
   - Body: the template after its front matter.
2. Check it against [agent-authoring.md](../references/agent-authoring.md), and fix each breach.
3. Plugin source: plan the canonical agent's path in [hosts.md](../references/hosts.md).
4. Hosts: write the draft's fields and body to the request per [writer.md](../references/writer.md).
5. Hosts: run the writer with `--plan` per [writer.md](../references/writer.md).
   - Non-zero exit: quote the writer's output, then stop.
6. Fill [agent-plan.md](../assets/agent-plan.md).
7. End the turn and wait for the user's own answer.
   - Revision: apply it, then repeat from step 2.
   - Cancel: stop, cancelled.
8. Read [write](03-write.md) once approved.

## Output

The approved draft, request and paths.

## Rules

- Write nothing in the project.
