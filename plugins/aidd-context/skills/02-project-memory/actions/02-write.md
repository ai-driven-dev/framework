# 02 - Write

Write the memory the project deserves.

## Input

The person's reply to the list read sent.

## Process

1. From the project root, run the skill's `scripts/project-memory.cjs scaffold` with node, naming each conditional file to create, from the list or from a fact an answer adds: it creates the tree and each absent file from its template.
2. Write each file from the list and the answers only, per [memory-rules](../references/memory-rules.md).
3. From the project root, run the skill's `scripts/project-memory.cjs check` with node; after a fix, run it once more.
4. Go on to [wire](03-wire.md).

## Output

The written bank.

## Rules

- `aidd_docs/memory/` holds the [capability table](../references/capabilities.md)'s files and the team's own, kept as they are.
- Create `internal/decisions/` with the first decision record, not by scaffold.
- Name no file whose capability was answered no.
- Keep the `description` a template opens with, unless the file departs from it.
- Add an approved `description` to the file's front matter, keeping its other keys, on one short line no other file could carry.
- Fill a created file's template with the list's lines, dropping an empty section and an unanswered question.
- A fact goes to the file its capability row names, never to another file.
- A file the team keeps in `internal/` or `external/`, or under an Accepted name, is written there.
- Apply only what the reply approves; a move out of the bank counts as a removal.
- A caller's instruction may approve an addition, never a replace or a removal.
- Approving the items answers no question: ask it again.
