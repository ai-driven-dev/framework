# Codebase Map

## Areas

- `plugins/`: the product, one folder per plugin, with `plugins/<plugin>/.claude-plugin/plugin.json` and `skills/`.
- `cli/`: the `aidd` binary.
- `kanban/`: the task board, unwired from the CLI.
- `kits/`: Docker Sandbox kits, one per coding agent from one template, that install the recommended plugins through the `aidd` CLI, stamped with the release at publish.
- `scripts/`: the repository checks and generators lefthook and CI run. `scripts/writer-kit/` holds the code the generator writers share, copied into each skill.
- `aidd_docs/`: this memory, the rule sources under `rules/`, tasks, specs and product documents.
- `.claude/`: registers this checkout as a local marketplace; holds the `working-on-cli` and `release-video` skills.

## Entry points

- Binary: `cli/src/cli.ts`, built to `dist/cli.js`; run `cd cli && pnpm build`.
- Workflow: each plugin's `skills/<NN>-<name>/SKILL.md`.
- Memory hook: `plugins/aidd-context/hooks/memory.cjs`, `load` on `SessionStart`, `sync` on `Stop`.
- Hook sources: `scripts/check/engine/`, copied into plugins by `sync.cjs`.

## Packages

- `cli` (`@ai-driven-dev/cli`): the only published package.
- `kanban` (`@ai-driven-dev/kanban-source`): private; depends on npm packages only.
