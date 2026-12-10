# Hosts

Where each host AI tool keeps a project's skills.

| Host / ID | Skill root | Official source |
| --- | --- | --- |
| Claude Code / `claude` | `.claude/skills/<name>/` | [Skills](https://code.claude.com/docs/en/skills) |
| Cursor / `cursor` | `.cursor/skills/<name>/` | [Skills](https://cursor.com/docs/skills) |
| OpenCode / `opencode` | `.opencode/skills/<name>/` | [Skills](https://opencode.ai/docs/skills) |
| GitHub Copilot / `copilot` | `.github/skills/<name>/` | [CLI](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference#skill-frontmatter-fields), [VS Code](https://code.visualstudio.com/docs/agent-customization/agent-skills) |
| Codex CLI / `codex` | `.agents/skills/<name>/` | [Skills](https://learn.chatgpt.com/docs/build-skills) |
| Kilo Code / `kilo` | `.kilo/skills/<name>/` | [Skills](https://kilo.ai/docs/customize/skills) |
| Antigravity / `antigravity` | `.agents/skills/<name>/` | [Skills](https://antigravity.google/docs/skills) |
| Kiro / `kiro` | `.kiro/skills/<name>/` | [Skills](https://kiro.dev/docs/skills/) |
| Kimi Code CLI / `kimi` | `.agents/skills/<name>/` | [Skills](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/skills.html) |

- Kilo also loads `.agents/skills/`: never write one skill name at two roots the same host loads.
- A plugin source goes where the target host's plugin format puts skills.
