# 02 - Plan

Check the command, plan its files and get them approved.

## Input

The draft, name and targets.

## Process

1. Shape the draft on [command-template.md](../assets/command-template.md).
2. Check the draft against [command-authoring.md](../references/command-authoring.md), and fix each breach.
3. Plugin source: plan the canonical command's path per [hosts.md](../references/hosts.md).
4. Hosts: write the draft's fields and body to the request per [writer.md](../references/writer.md).
5. Hosts: run the writer with `--plan` per [writer.md](../references/writer.md).
   - Contract findings: fix the draft, then run it again.
6. Fill [command-plan.md](../assets/command-plan.md).
7. End the turn and wait for the user's own answer.
   - Revision: apply it, then repeat from step 2.
   - Cancel: stop, cancelled.
8. Read [write](03-write.md) once approved.

## Output

The approved draft, request and paths.

## Rules

- Write nothing in the project.
- Count only an answer given after the plan as its approval.
