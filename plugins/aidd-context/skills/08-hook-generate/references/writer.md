# Writer

Run `scripts/write-hook.cjs` to describe each host, then to write or remove one hook in each host's native format.

## Command

```sh
# Detect the installed hosts, writing nothing
node "$writer" --detect --project "$project_root"
node "$writer" --describe --hosts "$host_ids"
# Preview, writing nothing
node "$writer" --project "$project_root" --plan --input - <<'JSON'
$request
JSON
# Apply, once the user approves
node "$writer" --project "$project_root" --input - <<'JSON'
$request
JSON
node "$writer" --project "$project_root" --remove "$name"
```

## Variables

| Variable | Value |
| --- | --- |
| `$writer` | the absolute path of `scripts/write-hook.cjs`, next to the loaded `SKILL.md` |
| `$project_root` | the absolute path of the working directory, copied as the session reports it |
| `$host_ids` | the confirmed IDs from `hosts.md`, comma-separated |
| `$request` | the request below, as one JSON line; the quoted `JSON` markers keep the shell from changing it |

## Request

`{"name":"check-session","hosts":{"claude":{"event":"SessionStart","runner":"node","extension":"js","script":"console.log('Ready');\n"}},"nativeOptions":{"claude":{"statusMessage":"Checking session"}}}`

| Field | Holds |
| --- | --- |
| `name` | the hook, required |
| `hosts.<host>` | that host's handler, below |
| `nativeOptions.<host>` | any other field from the `--describe` docs; a plugin host takes none |

| Handler field | Holds |
| --- | --- |
| `event` | the event its description gives |
| `matcher` | the tool pattern, optional |
| `runner` | one command word, such as `node`, `python3` or `bash` |
| `extension` | the script's extension, without the dot |
| `script` | the script's full text |
| `timeout` | seconds before the host stops the script, 30 when absent |
| `plugin` | a plugin host's full module text with its options, in place of every field above |

## Options

| Option | Effect |
| --- | --- |
| `--describe` | Writes nothing; prints per host its doc, moments, effects, shell tool and its command argument, cwd, trust and the other hosts' hooks it also runs, each fact with its source. |
| `--plan` | Writes nothing; lists each path with `create`, `update`, `unchanged` or `delete`. |
| `--force` | Pass it when the approved plan lists an `update`: overwrites those paths; without it, the writer refuses. |

## Result

| Output | Meaning |
| --- | --- |
| `hosts` | after `--detect`, every installed host, supported here or not, `[]` when none; after `--describe`, the description |
| `changes` | each path and its operation |
| `error` | `{code, message}`; `code` is `USAGE`, `REFUSED`, `FILESYSTEM` or `INTERNAL` |
| exit | `0` done, `1` refusal, `2` usage error, `3` filesystem error, `4` writer bug; any non-zero exit comes with `error` |
| non-zero exit | quote `error.message` to the user, then stop unless the action names another step |
