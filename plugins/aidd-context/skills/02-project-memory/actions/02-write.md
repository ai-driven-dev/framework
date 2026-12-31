# 02 - Write

Write the memory the project deserves.

## Input

The person's reply to the list read sent.

## Process

1. Run the script's `scaffold`, naming each conditional file to create, from the list or from a fact an answer adds.
2. Write each file from the list and the answers only, per [memory-rules](../references/memory-rules.md).
3. Run the script's `check`.
   - An error on a line you wrote: fix it, then run `check` once more.
4. Read [wire](03-wire.md).

## Output

The written bank.

## Rules

- Create `internal/decisions/` with the first decision record, not by scaffold.
- Fill a created file's template with the list's lines, dropping an empty section and an unanswered question.
- Keep the template's `description`.
- Give a file without a `description` one short line on what it holds, that no other file could carry.
- A file the team keeps in `internal/` or `external/`, or under an Accepted name, is written there.
- Apply only what the reply approves.
- Ask once more a question the reply leaves open, then drop it.
- A move out of the bank counts as a removal.
- A caller's instruction may approve an addition, never a replace or a removal.
