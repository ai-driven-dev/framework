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
- Name no file whose capability was answered no.
- A fact goes to the file its [capability](../references/capabilities.md) row names, never to another file.
- Keep the team's own files as they are, except for a change the reply approves.
- Keep the `description` a template opens with, unless the file departs from it.
- Add an approved `description` to the file's front matter, keeping its other keys, on one short line no other file could carry.
- A file the team keeps in `internal/` or `external/`, or under an Accepted name, is written there.
- Apply only what the reply approves.
- Approving the items answers no question.
- Ask once more a question the reply leaves open, then drop it.
- A move out of the bank counts as a removal.
- A caller's instruction may approve an addition, never a replace or a removal.
