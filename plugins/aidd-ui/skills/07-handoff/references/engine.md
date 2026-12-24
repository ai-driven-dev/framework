# Engine

`<engine>` is `scripts/aidd-ui/aidd-ui.cjs` in this skill's folder, the one holding its `SKILL.md`, named by its full path and run with `node`.

`node <engine> help <command>` says what each does.

## Run

- Run the engine from the project root, and never read its source.
- Never bypass a hook.

## Steps

| Step | Command |
| --- | --- |
| conclude 1, write ui.md | `node <engine> handoff <folder> <screen id>…` |

## Owed

Nothing: the engine writes `ui.md` whole.
