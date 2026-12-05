# Write targets

| Host | Root | Official source |
| --- | --- | --- |
| Claude Code / `claude` | `.claude/skills/<name>/` | [Skills](https://code.claude.com/docs/en/skills) |
| Cursor / `cursor` | `.cursor/skills/<name>/` | [Skills](https://cursor.com/docs/skills) |
| OpenCode / `opencode` | `.opencode/skills/<name>/` | [Skills](https://opencode.ai/docs/skills) |
| GitHub Copilot / `copilot` | `.github/skills/<name>/` | [CLI](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference#skill-frontmatter-fields), [VS Code](https://code.visualstudio.com/docs/agent-customization/agent-skills) |
| Codex / `codex` | `.agents/skills/<name>/` | [Skills](https://learn.chatgpt.com/docs/build-skills) |
| Kilo Code / `kilo` | `.kilo/skills/<name>/` | [Skills](https://kilo.ai/docs/customize/skills) |
| Antigravity / `antigravity` | `.agents/skills/<name>/` | [Skills](https://antigravity.google/docs/skills) |
| Kiro / `kiro` | `.kiro/skills/<name>/` | [Skills](https://kiro.dev/docs/skills/) |
| Kimi Code CLI / `kimi` | `.agents/skills/<name>/` | [Skills](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/skills.html) |
| Plugin source | where the target host's plugin format puts skills | the target host's plugin docs |

## Requests

- Portable frontmatter holds `name` and `description`.
- Use the preview's `SKILL.md` paths as project targets and list action files separately.
- Native request: `{"name":"deploy","targets":["claude"],"nativeOptions":{"claude":{"disable-model-invocation":true}}}`. Take its fields from the host's official source above.
- Explicit paths: `codexDedicated: true` for `.codex/skills/`, `kiloShared: true` for `.agents/skills/`.
- Codex `agents/openai.yaml`: pass `codexConfig.content` as YAML text and `codexConfig.previous` as the verbatim current file on update.

- `$scaffold`: the absolute path of `scripts/scaffold-skill.cjs`, next to the loaded `SKILL.md`.
- `$project_root`: the absolute path of the working directory.
- `$skill_folder`: the absolute path of the skill's folder at a target.

Pass JSON on stdin with `printf '%s\n'`.

| Step | Command | Stdin |
| --- | --- | --- |
| Preview | `node "$scaffold" --native - "$project_root" --plan` | Native request |
| Scaffold | `node "$scaffold" - "$skill_folder"` | Approved action graph |
| Apply | `node "$scaffold" --native - "$project_root"` | Approved native request |

Action graph: `{"name":"deploy","description":"Deploys the project on request.","actions":[{"slug":"deploy","title":"Deploy","next":[{"end":"done"}]}]}`.

## Resolve a preview refusal

- Planned duplicate: offer a supported shared path or distinct names.
- Existing duplicate: compare both copies, propose what to keep, and confirm any move or removal.
- Incompatible options: offer common fields, a supported host config, or distinct names.

Show the conflict, ask which option to use, and preview again before writing.
