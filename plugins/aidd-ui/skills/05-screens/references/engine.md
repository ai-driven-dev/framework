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
| propose and conclude, write the showcase | `node <engine> showcase --lang <code>` |
| choose, keep the chosen variant; the engine records the others in `choices.md` | `node <engine> keep <set> <variant>` |
| propose and conclude, look | `node <engine> look <render.html>…` |
| conclude, record what this run created | `node <engine> bump --task <task folder> --created <id>…` |
| conclude, raise a screen sent back or changed | `node <engine> bump --task <task folder> --change "<one line>" <id>…` |
| conclude, raise a screen dropped | `node <engine> bump --task <task folder> --change "<one line>" --breaking <id>` |
| conclude, validate what this skill writes | `node <engine> validate --only screens,drafts` |
