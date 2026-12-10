# Writer

Run `scripts/write-command.cjs` to render one command as every confirmed host's native file.

## Command

```sh
# Detect the installed hosts, writing nothing
node "$writer" --detect --project "$project_root"
# Preview, writing nothing
node "$writer" --project "$project_root" --tools "$host_ids" --plan --input - <<'JSON'
$request
JSON
# Apply, once the user approves
node "$writer" --project "$project_root" --tools "$host_ids" --input - <<'JSON'
$request
JSON
```

## Variables

| Variable | Value |
| --- | --- |
| `$writer` | the absolute path of `scripts/write-command.cjs`, next to the loaded `SKILL.md` |
| `$project_root` | the absolute path of the working directory, copied as the session reports it |
| `$host_ids` | the confirmed IDs from `hosts.md`, comma-separated, or `plugin` for a plugin source, run with `--project` set to the plugin root |
| `$request` | the request below, as one JSON line; the quoted `JSON` markers keep the shell from changing it |

## Request

Fill it from the draft: each front matter key is a field, and `body` is the draft after its front matter.

`{"name":"release-ready","description":"Checks the release.","body":"...","argument-hint":"[version]","nativeOptions":{"claude":{"context":"fork"}}}`

| Field | Holds |
| --- | --- |
| `name`, `description`, `body` | the command, required |
| `argument-hint`, `model`, `agent`, `allowed-tools` | each one the command keeps |
| `disable-model-invocation` | a boolean, when the command keeps it |
| `nativeOptions.<host>` | any other field from the host docs in `hosts.md`, keyed `plugin` for a plugin source, e.g. `{"kilo":{"subtask":true}}` |

## Options

| Option | Effect |
| --- | --- |
| none | Writes each host's file. |
| `--plan` | Writes nothing; lists each file with `create`, `update` or `unchanged`. |
| `--force` | Pass it when the approved plan lists an `update`: overwrites those files; without it, the writer refuses. |

## Result

| Output | Meaning |
| --- | --- |
| `hosts` | after `--detect`, every installed host, supported here or not; `[]` when none |
| `files` | each path and its operation |
| `dropped` | each `{tool, field}` a host does not keep |
| `error` | `{code, message}`; `code` is `USAGE`, `REFUSED`, `FILESYSTEM` or `INTERNAL`; a request that breaks the command contract lists each finding as `path:line COMMAND-nn fix` |
| exit | `0` done, `1` refusal, `2` usage error, `3` filesystem error, `4` writer bug; any non-zero exit comes with `error` |
| non-zero exit | quote `error.message` to the user, then stop unless the action names another step |
