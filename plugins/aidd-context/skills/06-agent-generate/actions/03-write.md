# 03 - Write

Write the approved agent.

## Input

The approved draft, request and paths.

## Process

1. Plugin source: write the canonical agent at its planned path.
   - Run `$validator` per [writer.md](../references/writer.md) on it, fix each finding, and validate again.
   - Findings left after 3 passes: show them, then stop.
2. Hosts: run the writer per [writer.md](../references/writer.md) with the plan's options, without `--plan`.
3. Fill [agent-report.md](../assets/agent-report.md).

## Output

The files written.

## Rules

- Leave host files to the writer, never edit one by hand.
