# 01 - Read

Read the project and decide what the memory needs.

## Input

The project root, and the bank when one exists.

## Process

1. From the project root, run `changes` of [project-memory.cjs](../scripts/project-memory.cjs): no bank commit means a setup, else a refresh.
2. Read the project in the order of [reading sources](../references/reading-sources.md), the changed files first on a refresh.
3. Find its [capabilities](../references/capabilities.md), its [outside tools](../references/ecosystem-signals.md) and the [AI tools to wire](../references/tools.md).
4. On a refresh, review the bank per the [review protocol](../references/review-protocol.md).
5. List the file to create for each always or detected capability without one, the lines to add, and the bank lines to replace or remove with their reason.
6. If the list is empty and no tool is to be wired:
   - every bank line checked against the code: say the bank is current and stop
   - else: check the lines left, even when `changes` lists nothing
7. Send one message that fills the [changes template](../assets/templates/changes.md).

## Output

The list, sent; the turn ends there.

## Rules

- Write no file.
- Only what the code cannot say becomes a question, at most eight.
