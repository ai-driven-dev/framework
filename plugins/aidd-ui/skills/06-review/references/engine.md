# Engine

`<engine>` is `scripts/aidd-ui/aidd-ui.cjs` in this skill's folder, the one holding its `SKILL.md`, named by its full path and run with `node`.

`node <engine> help <command>` says what each does.

## Run

- Run the engine from the project root, and never read its source.
- After each write, fix what the hook or the validation reports.
- Never bypass a hook.
- Record the history without asking, and change only what was named.

## Task folder

The first row that applies decides. Never ask about it or mention it; it need not exist.

| When | Folder |
| --- | --- |
| The request names one | that one |
| `history.md` names one for this work | that one |
| It starts new work | a new one under `aidd_docs/tasks/` |

## Steps

| Step | Command |
| --- | --- |
| propose 1, write the showcase | `node <engine> showcase --lang <code>` |
| conclude 6, write the showcase | `node <engine> showcase --lang <code>` |
| propose 2, look at each page | `node <engine> look <page.html>…` |
| write 2, write the review | `node <engine> review --task <task folder> <review id> <<'COPY'`, the copy, then `COPY` |
| conclude 1, publish one record | `node <engine> publish <id>` |
| conclude 2 and 4, validate | `node <engine> validate` |
| conclude 5, raise a record sent back | `node <engine> bump --task <task folder> --change "<one line>" <id>…` |

## Owed

Nothing: the review is written whole.
