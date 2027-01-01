# 02 - Write

Write the memory the project deserves.

## Input

The person's reply to the list read sent.

## Process

1. From the project root, run `scaffold` of [project-memory.cjs](../scripts/project-memory.cjs), naming each conditional file to create, from the list or from a fact an answer adds.
2. Write each approved item and each answer in the file its [capability](../references/capabilities.md) row names, per [memory-rules](../references/memory-rules.md).
   - Created file: fill its template, dropping an empty section and an unanswered question, and keep it however thin.
   - First decision record: create `internal/decisions/` for it.
3. Run `check` of the same script.
   - Error on a line you wrote: fix it, then run `check` once more.
   - Warned line the code confirms: keep it.
4. Read [wire](03-wire.md).

## Output

The written bank.

## Rules

- Apply only what the reply approves, and keep the team's own files as they are otherwise.
- Approving the items answers no question: ask an open one once more, then drop it.
- A caller's instruction may approve an addition, never a replace, a removal or a move out of the bank.
