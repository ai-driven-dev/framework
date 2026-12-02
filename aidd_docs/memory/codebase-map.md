# Codebase Map

## Areas

| Path | Holds |
| --- | --- |
| `plugins/` | the product: one folder per plugin, with `plugins/<plugin>/.claude-plugin/plugin.json` and `skills/`, optionally `agents/`, `commands/`, `hooks/`, `rules/` |
| `cli/` | the `aidd` binary; its tree is in [`internal/cli/codebase-map.md`](internal/cli/codebase-map.md) |
| `kanban/` | the task board |
| `scripts/` | repository checks and generators run by lefthook and CI |
| `docs/` | the human docs |
| `aidd_docs/` | this memory bank, plus tasks, specs and product documents |
| `.claude-plugin/` | `marketplace.json`, the plugin manifest |
| `.claude/` | registers this checkout as a local marketplace; holds the `working-on-cli` and `release-video` skills |
| `.github/` | workflows, issue templates, rulesets |

## Entry points

| Entry | Path |
| --- | --- |
| Binary | `cli/src/cli.ts`, built to `dist/cli.js`, bin `aidd` |
| Workflow | `plugins/<plugin>/skills/<NN>-<name>/SKILL.md` |
| Memory hook | `plugins/aidd-context/hooks/memory.cjs`: `load` on `SessionStart`, `sync` on `Stop` |

## Packages

- `cli` (`@ai-driven-dev/cli`): published to npm, the only published package.
- `kanban` (`@ai-driven-dev/kanban-source`): private, with its own lockfile; depends on npm packages only.
