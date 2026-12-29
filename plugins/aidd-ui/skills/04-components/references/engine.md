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
| prepare, what a change reaches | `node <engine> impact <id>…` |
| write, raise what a change reaches | `node <engine> bump --task <task folder> --change "<one line>" [--breaking] <agreed refs>` |
| write, raise a removal | `node <engine> bump --task <task folder> --removed <ids>`, in place of `--change` |
| write, write the showcase | `node <engine> showcase --lang <code>` |
| write, keep the chosen variant; the engine records the others in `choices.md` | `node <engine> keep <set> <variant>` |
| write, generate the stylesheet | `node <engine> tokens`, until it exits 0 |
| write, record what this run created | `node <engine> bump --task <task folder> --created <id>…` |
| conclude, validate what this skill writes | `node <engine> validate --only components,assets,drafts` |
| conclude, look at what the change reached | `node <engine> look <render.html>…` |
| conclude, write the showcase | `node <engine> showcase --lang <code>` |
