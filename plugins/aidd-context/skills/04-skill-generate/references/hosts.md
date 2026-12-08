# Hosts

Which host AI tools a project has installed, and where each keeps a project's skills.

| Host / ID | Detected when | Skill root | Official source |
| --- | --- | --- | --- |
| Claude Code / `claude` | `.claude/` or `CLAUDE.md` | `.claude/skills/<name>/` | [Skills](https://code.claude.com/docs/en/skills) |
| Cursor / `cursor` | `.cursor/` | `.cursor/skills/<name>/` | [Skills](https://cursor.com/docs/skills) |
| OpenCode / `opencode` | `.opencode/`, `opencode.json` or `opencode.jsonc` | `.opencode/skills/<name>/` | [Skills](https://opencode.ai/docs/skills) |
| GitHub Copilot / `copilot` | `.github/copilot-instructions.md` or `.github/{instructions,agents,skills,prompts}/` | `.github/skills/<name>/` | [CLI](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference#skill-frontmatter-fields), [VS Code](https://code.visualstudio.com/docs/agent-customization/agent-skills) |
| Codex CLI / `codex` | `.codex/` | `.agents/skills/<name>/` | [Skills](https://learn.chatgpt.com/docs/build-skills) |
| Kilo Code / `kilo` | `.kilo/`, `.kilocode/`, `kilo.json` or `kilo.jsonc` | `.kilo/skills/<name>/` | [Skills](https://kilo.ai/docs/customize/skills) |
| Antigravity / `antigravity` | `.agents/agents/`, `.agents/rules/`, `.agent/rules/`, `.agent/skills/` or `.agents/hooks.json` | `.agents/skills/<name>/` | [Skills](https://antigravity.google/docs/skills) |
| Kiro / `kiro` | `.kiro/` | `.kiro/skills/<name>/` | [Skills](https://kiro.dev/docs/skills/) |
| Kimi Code CLI / `kimi` | `.kimi-code/` | `.agents/skills/<name>/` | [Skills](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/skills.html) |

- A host's detection path is not its skill root: Codex is detected by `.codex/` and keeps skills in `.agents/skills/`.
- Every host reads `AGENTS.md`, so it signals none.
- Test each listed path itself, never its parent: `.agents/skills/` alone signals no host.
- No signal matches: confirm the host.
- Kilo also loads `.agents/skills/`: never write one skill name at two roots the same host loads.
- A plugin source goes where the target host's plugin format puts skills.
