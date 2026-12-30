# Hosts

Where each host AI tool keeps a project's agents.

| Host / ID | Agent file |
| --- | --- |
| Claude Code / `claude` | `.claude/agents/<name>.md` |
| Cursor / `cursor` | `.cursor/agents/<name>.md` |
| GitHub Copilot / `copilot` | `.github/agents/<name>.agent.md` |
| Antigravity / `antigravity` | `.agents/agents/<name>/agent.md` |
| Codex CLI / `codex` | `.codex/agents/<name>.toml` |
| OpenCode / `opencode` | `.opencode/agents/<name>.md` |
| Kilo Code / `kilo` | `.kilo/agents/<name>.md` |
| Kiro / `kiro` | `.kiro/agents/<name>.md` |
| Kimi Code CLI / `kimi` | `.kimi-code/agents/<name>.md` |

A plugin source is one canonical agent: the draft as one file in the Claude Code format, at `agents/<name>.md` under the plugin root, with no per-host copy. The writer's `plugin` target writes it.

Facts the writer cannot enforce:

- The Codex `workspace-write` sandbox denies writes under `.agents/`, so an Antigravity target fails when run from Codex.

Sources: [Claude](https://code.claude.com/docs/en/sub-agents), [Cursor](https://cursor.com/docs/subagents), [Copilot](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference#custom-agent-frontmatter-fields), [Antigravity](https://antigravity.google/docs/subagents), [Codex](https://developers.openai.com/codex/subagents), [OpenCode V2](https://opencode.ai/v2/docs/agents), [Kilo](https://kilo.ai/docs/customize/custom-subagents), [Kiro](https://kiro.dev/docs/custom-agents/configuration-reference/), [Kimi](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/agents).
