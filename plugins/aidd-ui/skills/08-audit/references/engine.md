# Engine

`<engine>` is `scripts/aidd-ui/aidd-ui.cjs` in this skill's folder, the one holding its `SKILL.md`, named by its full path and run with `node`.

## Run

- Run the engine from the project root, and never read its source.
- Run no engine command but `validate` and `compare`: the others write.

## Steps

| Step | Command |
| --- | --- |
| scan, find the gaps | `node <engine> validate` |
| scan, draw each capture's design | `node <engine> compare` |
| report, check the report | `node scripts/validate-ui-audit.cjs <report>` in this skill's folder |
