# Hosts

Which host AI tools receive rules, and what each receives.

| Host / ID | Receives |
| --- | --- |
| Claude Code / `claude` | a copy in `.claude/rules/<category>/` |
| Cursor / `cursor` | a copy in `.cursor/rules/<category>/` |
| GitHub Copilot / `copilot` | a copy in `.github/instructions/<category>/` |
| Antigravity / `antigravity` | a flat copy in `.agents/rules/` |
| Codex CLI / `codex` | a line in the root `AGENTS.md` index |
| OpenCode / `opencode` | a line in the root `AGENTS.md` index, which OpenCode loads on its own; no copy and no `instructions` glob, which would load every rule in every session |
| Kilo Code / `kilo` | a copy in `.kilo/rules/<category>/` and the `.kilo/rules/**/*.md` entry in kilo config `instructions` |
| Kiro / `kiro` | a flat copy in `.kiro/steering/` |
| Kimi Code CLI / `kimi` | a line in the root `AGENTS.md` index |

A host that loads subfolders gets the source's category folder; any other gets a flat `<category>-<slug>` file.

Kilo copies have no per-rule front matter.
