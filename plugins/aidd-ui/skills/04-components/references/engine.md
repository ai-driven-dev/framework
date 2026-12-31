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
| It changes a validated element | a new one under `aidd_docs/tasks/` |
| `history.md` names one for this work | that one |
| It starts new work | a new one under `aidd_docs/tasks/` |

## Steps

| Step | Command |
| --- | --- |
| prepare 5, what a change reaches | `node <engine> impact <id>…` |
| write 2, raise what a change reaches | `node <engine> bump --task <task folder> --change "<one line>" [--breaking] <agreed refs>` |
| write 2, raise a removal | `node <engine> bump --task <task folder> --removed <ids>`, in place of `--change` |
| write 3, write the showcase | `node <engine> showcase --lang <code>` |
| write 3, keep the chosen variant; the engine records the others in `choices.md` | `node <engine> keep <set> <variant>` |
| write 5, generate the stylesheet | `node <engine> tokens`, until it exits 0 |
| write 6, record what this run created | `node <engine> bump --task <task folder> --created <id>…` |
| conclude 1 and 4, validate | `node <engine> validate` |
| conclude 5, look at what the change reached | `node <engine> look <render.html>…` |
| conclude 6, write the showcase | `node <engine> showcase --lang <code>` |

## Owed

| Problem | Owed by | Gone once |
| --- | --- | --- |
| V1, record without render | this skill | its render is written |
