# Hosts

Where each host AI tool keeps a project's slash commands.

| Host / ID | Command file |
| --- | --- |
| Claude Code / `claude` | `.claude/commands/<name>.md` |
| Cursor / `cursor` | `.cursor/commands/<name>.md` |
| GitHub Copilot / `copilot` | `.github/prompts/<name>.prompt.md` |
| OpenCode / `opencode` | `.opencode/commands/<name>.md` |
| Kilo Code / `kilo` | `.kilo/commands/<name>.md` |

Codex CLI keeps no project command: it reads prompts only from `~/.codex/prompts/`. Kimi Code CLI has none either: a skill is its slash command.

A plugin source holds one canonical command: the Claude Code frontmatter plus the filled template, where the target host's plugin format puts commands, with no per-host copy. The writer's `plugin` target writes it.

Sources: [Claude](https://code.claude.com/docs/en/slash-commands), [Cursor](https://cursor.com/help/customization/skills), [Copilot](https://code.visualstudio.com/docs/agent-customization/prompt-files), [OpenCode](https://opencode.ai/docs/commands/), [Kilo](https://kilo.ai/docs/customize/workflows), [Codex](https://learn.chatgpt.com/docs/custom-prompts), [Kimi](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/skills).
