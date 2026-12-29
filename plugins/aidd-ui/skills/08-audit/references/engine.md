# Engine

`<engine>` is `scripts/aidd-ui/aidd-ui.cjs` in this skill's folder, the one holding its `SKILL.md`, named by its full path and run with `node`.

## Run

- Run the engine from the project root, and never read its source.
- Run no engine command but `validate`: the others write.

## Steps

| Step | Command |
| --- | --- |
| scan, find the gaps | `node <engine> validate` |
| report, check the report | `node scripts/validate-ui-audit.cjs <report>` in this skill's folder |
