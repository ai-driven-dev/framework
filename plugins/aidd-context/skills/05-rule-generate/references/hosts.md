# Hosts

Which host AI tools receive rules, and what each receives.

| Host / ID | Rule for every file | Scoped rule |
| --- | --- | --- |
| Claude Code / `claude` | `.claude/rules/<category>/` | same, with `paths` |
| Cursor / `cursor` | `.cursor/rules/<category>/` | same, with `globs` |
| GitHub Copilot / `copilot` | `.github/instructions/<category>/` | same, with `applyTo` |
| Antigravity / `antigravity` | `.agents/rules/<category>-<slug>.md` | same, with `trigger: glob` |
| Codex CLI / `codex` | a line in the root `AGENTS.md` index | same |
| OpenCode / `opencode` | `.opencode/rules/<category>/`, loaded by the `.opencode/rules/*/*.md` entry in opencode config `instructions` | `.opencode/rules/scoped/<category>/`, loaded by `.opencode/plugin/aidd-scoped-rules.js` once the session reads or edits a covered file |
| Kilo Code / `kilo` | `.kilo/rules/<category>/`, loaded by the `.kilo/rules/**/*.md` entry in kilo config `instructions` | same, loaded in every session |
| Kiro / `kiro` | `.kiro/steering/<category>-<slug>.md` | same, with `inclusion: fileMatch` |
| Kimi Code CLI / `kimi` | a line in the root `AGENTS.md` index | same |

## Limits

- Kilo and OpenCode copies carry no front matter.
- Kilo also reads the OpenCode config: a rule targeting both may load twice.
- OpenCode: a covered file written before any covered file is read gets no rule.
