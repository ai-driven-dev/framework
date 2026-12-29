# Hosts

Which host AI tools receive rules, and what each receives.

| Host / ID | Receives |
| --- | --- |
| Claude Code / `claude` | a copy in `.claude/rules/<category>/` |
| Cursor / `cursor` | a copy in `.cursor/rules/<category>/` |
| GitHub Copilot / `copilot` | a copy in `.github/instructions/<category>/` |
| Antigravity / `antigravity` | a flat copy in `.agents/rules/` |
| Codex CLI / `codex` | a line in the root `AGENTS.md` index |
| OpenCode / `opencode` | a rule for every file: a copy in `.opencode/rules/<category>/` and the `.opencode/rules/**/*.md` entry in opencode config `instructions`; a scoped rule: a copy in `.opencode/scoped-rules/<category>/`, loaded by `.opencode/plugin/aidd-scoped-rules.js` |
| Kilo Code / `kilo` | a copy in `.kilo/rules/<category>/` and the `.kilo/rules/**/*.md` entry in kilo config `instructions` |
| Kiro / `kiro` | a flat copy in `.kiro/steering/` |
| Kimi Code CLI / `kimi` | a line in the root `AGENTS.md` index |

A host that loads subfolders gets the source's category folder; any other gets a flat `<category>-<slug>` file.

Kilo and OpenCode copies have no per-rule front matter. Kilo also reads the OpenCode config, so it may load a rule targeting both twice.

OpenCode loads a scoped rule into a session once that session reads or edits a file the rule covers. A covered file written before any covered file is read gets no rule. Kilo loads every rule, scoped or not.
