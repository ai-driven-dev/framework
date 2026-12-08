# 02 - Plan

Draft each host's handler, plan the writes and get them approved.

## Input

The frame, or the trial failure verify sends back.

## Process

1. Add or update: draft each host's handler per [hook-authoring.md](../references/hook-authoring.md), from that host's description.
   - Trial failure: fix the handler for what the host did.
2. Add or update: write the request per [writer.md](../references/writer.md).
3. Run the writer with `--plan` per [writer.md](../references/writer.md).
   - Non-zero exit: quote the writer's output, then read [frame](01-frame.md).
4. Fill [hook-plan.md](../assets/hook-plan.md).
5. End the turn and wait for the user's answer.
   - Revision: read [frame](01-frame.md).
   - Cancel: stop, cancelled.
6. Read [write](03-write.md) once approved.

## Output

The approved request and paths, or the cancellation.

## Rules

- Write nothing in the project.
- Count only an answer given after this plan as its approval.
