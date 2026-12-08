# Writer

Run `scripts/write-agent.cjs` to render one agent as every confirmed host's native file.

## Command

```sh
# Preview, writing nothing
node "$writer" --project "$project_root" --tools "$host_ids" --plan --input - <<'JSON'
$request
JSON
# Apply, once the user approves
node "$writer" --project "$project_root" --tools "$host_ids" --input - <<'JSON'
$request
JSON
node "$validator" "$project_root/.claude/agents/$name.md"
```

## Variables

| Variable | Value |
| --- | --- |
| `$writer` | the absolute path of `scripts/write-agent.cjs`, next to the loaded `SKILL.md` |
| `$validator` | the absolute path of `scripts/validate-agent.cjs`, next to the loaded `SKILL.md`; it prints one `path:line AGENT-nn fix` per finding, nothing when clean |
| `$project_root` | the absolute path of the working directory, copied as the session reports it |
| `$host_ids` | the confirmed IDs from `hosts.md`, comma-separated |
| `$request` | the request below, as one JSON line; the quoted `JSON` markers keep the shell from changing it |

Run the validator on the Claude Code rendering or the plugin source; the same contract covers each other host's file, where OpenCode and Kilo carry no `name`.

## Request

`{"name":"reviewer","description":"Reviews a diff.","body":"...","model":"haiku","nativeOptions":{"claude":{"maxTurns":3}}}`

| Field | Holds |
| --- | --- |
| `name`, `description`, `body` | the agent, required |
| `model`, `effort`, `tools` | each one the agent keeps |
| `color`, `permissionMode`, `disallowedTools` | Claude Code only |
| `include-custom-instructions` | Copilot only |
| `nativeOptions.<host>` | any other field from the host docs in `hosts.md`, e.g. `{"kilo":{"temperature":0.25}}` |

## Options

| Option | Effect |
| --- | --- |
| none | Writes each host's file; a failure midway leaves earlier files written. |
| `--plan` | Writes nothing; lists each file with `create`, `update` or `unchanged`. |
| `--force` | Overwrites each file the plan lists as `update`; without it, the writer refuses. |

## Result

| Output | Meaning |
| --- | --- |
| `files` | each path and its operation |
| `dropped` | each `{tool, field}` a host does not keep |
| `error` | `{code, message}`; `code` is `USAGE`, `REFUSED`, `FILESYSTEM` or `INTERNAL` |
| exit | `0` done, `1` refusal, `2` usage error, `3` filesystem error, `4` writer bug; any non-zero exit comes with `error` |
