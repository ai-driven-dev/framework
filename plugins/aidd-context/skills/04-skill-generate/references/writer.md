# Writer

Run `scripts/write-skill.cjs` to publish the source to every other confirmed host.

## Source

| Fact | Value |
| --- | --- |
| Folder | the existing skill's folder, else the first target's root in `hosts.md` |
| Frontmatter | `name` and `description` only, per [Agent Skills](https://agentskills.io/specification) |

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
| `$writer` | the absolute path of `scripts/write-skill.cjs`, next to the loaded `SKILL.md` |
| `$project_root` | the absolute path of the working directory, copied as the session reports it |
| `$host_ids` | the confirmed IDs from `hosts.md`, comma-separated |
| `$request` | the request below, as one JSON line; the quoted `JSON` markers keep the shell from changing it |

## Request

`{"name":"deploy","source":".claude/skills/deploy","nativeOptions":{"claude":{"disable-model-invocation":true}}}`

| Field | Holds |
| --- | --- |
| `name` | the skill, as its `SKILL.md` names it |
| `source` | the project-relative folder of the source |
| `nativeOptions.<host>` | each other field the plan confirms, as its official source writes it; a host left out keeps its fields, `{}` clears them |

## Options

| Option | Effect |
| --- | --- |
| none | Writes each copy. |
| `--plan` | Writes nothing; lists each file with `create`, `update` or `unchanged`. |
| `--force` | Pass it when the approved plan lists an `update`: overwrites those copy files; without it, the writer refuses. |

## Result

| Output | Meaning |
| --- | --- |
| `hosts` | after `--detect`, every installed host, supported here or not; `[]` when none |
| `files` | each path and its operation |
| `error` | `{code, message}`; `code` is `USAGE`, `REFUSED`, `FILESYSTEM` or `INTERNAL`; a source that breaks the skill contract lists each finding as `path:line SKILL-nn fix` |
| exit | `0` done, `1` refusal, `2` usage error, `3` filesystem error, `4` writer bug; any non-zero exit comes with `error` |
| non-zero exit | quote `error.message` to the user, then stop unless the action names another step |
