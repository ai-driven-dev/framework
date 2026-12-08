# 03 - Write

Write the approved command.

## Input

The approved draft, request and paths.

## Process

1. Plugin source: write the canonical command at its planned path.
2. Hosts: run the writer per [writer.md](../references/writer.md) with the plan's options, without `--plan`.
   - Planned `update`: add `--force`.
   - Non-zero exit: quote the writer's output, then stop.
3. Run `$validator` per [writer.md](../references/writer.md) on the plugin source, else on `.claude/commands/<name>.md`.
   - Neither file exists: skip this step.
   - Finding: fix the request or the plugin source, never a host file by hand, rewrite with `--force`, and validate again.
   - Findings left after 3 passes: show them, then stop.
   - Exit 2: quote the output, then stop.
   - Fix that changes approved content: show the diff to the user before rewriting.
   - Writer refusal on the rewrite: quote it, then stop.
4. Fill [command-report.md](../assets/command-report.md).

## Output

The files written.

## Rules

- Leave host files to the writer, never edit one by hand.
