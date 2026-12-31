# 01 - Read

Read the project and decide what the memory needs.

## Input

The project root, and the bank when one exists.

## Process

1. Run the script's `changes`: no bank commit means a setup, else a refresh.
2. Read the project in the order of [reading sources](../references/reading-sources.md), the changed files first on a refresh.
3. Find its [capabilities](../references/capabilities.md), its [outside tools](../references/ecosystem-signals.md) and the [AI tools to wire](../references/tools.md).
4. On a refresh, review the bank per the [review protocol](../references/review-protocol.md).
5. With nothing to change and no tool to wire, say the bank is current and stop.
6. Send one message that fills the [changes template](../assets/templates/changes.md).

## Output

The list, sent; the turn ends there.

## Rules

- Write no file.
- Only what the code cannot say becomes a question, at most eight.
