# Write targets

Where a skill tree is written, per host.

## Targets

| Host | Root | Official source |
| --- | --- | --- |
| Claude Code | `.claude/skills/<name>/` | [Skills](https://code.claude.com/docs/en/skills) |
| Cursor | `.cursor/skills/<name>/` | [Skills](https://cursor.com/docs/skills) |
| OpenCode | `.opencode/skills/<name>/` | [Skills](https://opencode.ai/docs/skills) |
| GitHub Copilot | `.github/skills/<name>/` | [CLI](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference#skill-frontmatter-fields), [VS Code](https://code.visualstudio.com/docs/agent-customization/agent-skills) |
| Codex | `.agents/skills/<name>/` | [Skills](https://learn.chatgpt.com/docs/build-skills) |
| Kilo Code | `.kilo/skills/<name>/` | [Skills](https://kilo.ai/docs/customize/skills) |
| Antigravity | `.agents/skills/<name>/` | [Skills](https://antigravity.google/docs/skills) |
| Kiro | `.kiro/skills/<name>/` | [Skills](https://kiro.dev/docs/skills/) |
| Kimi Code CLI | `.agents/skills/<name>/` | [Skills](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/skills.html) |
| Plugin source | where the target host's plugin format puts skills | the target host's plugin docs |

- Kilo also loads `.agents/skills/`: never write one skill name at two roots the same host loads.

## Writer

- Source: the existing skill's folder, else the first target's root.
- Source frontmatter: `name` and `description` only, per [Agent Skills](https://agentskills.io/specification).
- Publish the source with `scripts/write-skill.cjs`.

```sh
# Preview, writing nothing
node "$writer" --project "$project_root" --tools "$host_ids" --plan --input - <<'JSON'
$request
JSON
# Apply, once the user approves
node "$writer" --project "$project_root" --tools "$host_ids" --input - <<'JSON'
$request
JSON
```

| Variable | Value |
| --- | --- |
| `$writer` | the absolute path of `scripts/write-skill.cjs`, next to the loaded `SKILL.md` |
| `$project_root` | the absolute path of the working directory |
| `$host_ids` | the confirmed hosts, comma-separated, among `claude`, `cursor`, `copilot`, `antigravity`, `codex`, `kimi`, `opencode`, `kilo`, `kiro` |
| `$request` | the request below, as one JSON line; the quoted `JSON` markers keep the shell from changing it |

`{"name":"deploy","source":".claude/skills/deploy","nativeOptions":{"claude":{"disable-model-invocation":true}}}`

| Field | Holds |
| --- | --- |
| `name` | the skill, as its `SKILL.md` names it |
| `source` | the project-relative folder of the source |
| `nativeOptions.<host>` | each other field the plan confirms, as its official source writes it; a host left out keeps its fields, `{}` clears them |

| Option | Effect |
| --- | --- |
| none | Writes each copy. |
| `--plan` | Writes nothing; lists each file with `create`, `update` or `unchanged`. |
| `--force` | Overwrites each copy file the plan lists as `update`; without it, the writer refuses. |

| Output | Meaning |
| --- | --- |
| `files` | each path and its operation |
| `error` | `{code, message}`; `code` is `USAGE`, `REFUSED`, `FILESYSTEM` or `INTERNAL`; a source that breaks the skill contract lists each finding as `path:line SKILL-nn fix` |
| exit | `0` done, `1` refusal, `2` usage error, `3` filesystem error, `4` writer bug; any non-zero exit comes with `error` |
