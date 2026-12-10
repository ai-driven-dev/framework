# AI mapping (explore scan paths)

Where to look for each artifact type per AI tool. Scan-only: the paths and formats the survey and drill actions read. This is explore's own minimal map, the single source of per-tool surfaces. Actions never hardcode a tool.

## Presence signal

A tool is present only when one of its own mapped surfaces below holds a file. A shared parent directory is never a signal by itself.

Resolve shared `.agents/` paths from declared tools or the AIDD manifest; otherwise report ambiguous ownership.

## AI quick map - content artifacts

| AI             | Agents                      | Commands / Prompts                            | Rules                                    | Skills                                | Context file                      |
| -------------- | --------------------------- | --------------------------------------------- | ---------------------------------------- | ------------------------------------- | --------------------------------- |
| Claude Code    | `.claude/agents/`           | `.claude/commands/`                           | `.claude/rules/`                         | `.claude/skills/`                     | `CLAUDE.md`                       |
| Cursor         | `.cursor/agents/`           | `.cursor/commands/`                           | `.cursor/rules/`                         | `.cursor/skills/`                     | `AGENTS.md`                       |
| OpenCode       | `.opencode/agents/`         | `.opencode/commands/`                         | `aidd_docs/rules/` (canonical sources); shared `aidd_rules` contribution in root `AGENTS.md`  | `.opencode/skills/`                   | `AGENTS.md`                       |
| GitHub Copilot | `.github/agents/*.agent.md` | `.github/prompts/*.prompt.md`                 | `.github/instructions/**/*.instructions.md` | `.github/skills/`                     | `.github/copilot-instructions.md` |
| Codex CLI      | `.codex/agents/{name}.toml` | **Not supported**                             | `aidd_docs/rules/` (canonical sources); shared `aidd_rules` contribution in root `AGENTS.md`, not execution policies | `.agents/skills/aidd-{name}/SKILL.md` | `AGENTS.md`                       |
| Antigravity CLI | `.agents/agents/{name}/agent.md`, `.agents/plugins/<plugin>/agents/` | Not mapped                          | `.agents/rules/<category>-<slug>.md`, flat | `.agents/skills/aidd-{name}/SKILL.md`, `.agents/plugins/<plugin>/skills/` | `AGENTS.md`                       |
| Kilo Code | `.kilo/agents/{name}.md` | `.kilo/commands/` | `.kilo/rules/<category>/{name}.md` | `.kilo/skills/` | `AGENTS.md` |
| Kiro | `.kiro/agents/{name}.md` | Not mapped | Not mapped | `.kiro/skills/aidd-{name}/SKILL.md` | `AGENTS.md` |
| Kimi Code CLI | `.kimi-code/agents/{name}.md` | Not mapped | Not mapped | `.agents/skills/aidd-{name}/SKILL.md` | `AGENTS.md` |

## AI quick map - hooks, plugins

| AI             | Hooks                                                                                          | Plugin manifest              |
| -------------- | ---------------------------------------------------------------------------------------------- | ---------------------------- |
| Claude Code    | `.claude/settings.json` `hooks` key OR `<plugin>/hooks/hooks.json` OR inline in skill/agent header | `.claude-plugin/plugin.json` |
| Cursor         | `.cursor/hooks.json` (project), `~/.cursor/hooks.json` (user), `<plugin>/hooks/hooks.json` (plugin) | `.cursor-plugin/plugin.json` |
| OpenCode       | JS/TS module under `.opencode/plugins/` (parse as JS, not JSON)                                | Not supported                |
| GitHub Copilot | `.github/hooks/*.json` (workspace), `~/.copilot/hooks` (user), `<plugin>/hooks.json` or `<plugin>/hooks/hooks.json` (plugin) | `plugin.json` at plugin root |
| Codex CLI      | `.codex/hooks.json` (project / user) OR `[hooks]` table in `.codex/config.toml`               | `.codex-plugin/plugin.json`  |
| Antigravity CLI | `.agents/hooks.json` (project, flat), `<plugin>/hooks.json` (plugin), keyed by hook name      | `.agents/plugins/<plugin>/plugin.json` |
| Kilo Code      | JS module under `.kilo/plugin/` (parse as JS, not JSON)                                        | Not mapped                   |
| Kiro           | `.kiro/hooks/*.json` (project)                                                                 | Not mapped                   |
| Kimi Code CLI  | `[[hooks]]` in `~/.kimi-code/config.toml` (user only), or a plugin manifest's `hooks`                                          | Not mapped                   |

## MCP config per tool

| Tool           | MCP config file                                  | Servers key   |
| -------------- | ------------------------------------------------ | ------------- |
| Claude Code    | `.mcp.json` (project root)                       | `mcpServers`  |
| Cursor         | `.cursor/mcp.json`                               | `mcpServers`  |
| OpenCode       | `opencode.json` or `opencode.jsonc`                                  | `mcp`         |
| GitHub Copilot | `.vscode/mcp.json` (VS Code); `~/.copilot/mcp-config.json` (CLI) | `servers` (VS Code); `mcpServers` (CLI) |
| Codex CLI      | `.codex/config.toml`                             | `[mcp_servers.*]` |
| Antigravity CLI | `.agents/mcp_config.json`; `<plugin>/mcp_config.json` (plugin) | `mcpServers` |
| Kilo Code      | `kilo.json`, `kilo.jsonc`, `.kilo/kilo.json` or `.kilo/kilo.jsonc`                      | `mcp`         |
| Kimi Code CLI  | `.kimi-code/mcp.json`                            | `mcpServers`  |

## Path layout per tool

Rules and commands follow a two-layout scheme. Subdir-tools organize files under named category or phase subdirectories; flat-tools (GitHub Copilot) write all files directly into the surface root with a category or phase index as a filename prefix.

| Layout          | Surface   | Tools                                    | Example                                                        |
| --------------- | --------- | ---------------------------------------- | -------------------------------------------------------------- |
| Subdir          | Rules     | Claude Code, Cursor, GitHub Copilot, Kilo Code, OpenCode; canonical Codex/OpenCode sources      | `<rules root>/02-programming-languages/2-typescript-naming.md` |
| Subdir          | Commands  | Claude Code, Cursor, OpenCode            | `<commands root>/10_maintenance/fix-issue.md`                  |
| Flat            | Commands  | GitHub Copilot                           | `.github/prompts/fix-issue.prompt.md`                          |

## Plugin install locations per tool

Where to scan when enumerating installed plugins (not the plugin manifest path inside the plugin tree).

| Tool | Install location(s) |
| ---- | ------------------- |
| Claude Code    | `~/.claude/plugins/cache/` (marketplace-installed); project-local `.claude-plugin/` for plugins committed to the repo |
| Cursor         | `~/.cursor/plugins/local/<plugin>` (local symlink); marketplace install path (managed by Cursor) |
| OpenCode       | `~/.config/opencode/plugins/` (global JS/TS modules); `~/.cache/opencode/node_modules/` (npm-installed); project `.opencode/plugins/` |
| GitHub Copilot | macOS: `~/Library/Application Support/Code/agentPlugins/` ; Linux: `~/.config/Code/agentPlugins/` ; Windows: `%APPDATA%\Code\agentPlugins\` ; CLI-installed: `~/.copilot/installed-plugins/` |
| Codex CLI      | `~/.codex/plugins/cache/$MARKETPLACE/$PLUGIN/$VERSION/` |
