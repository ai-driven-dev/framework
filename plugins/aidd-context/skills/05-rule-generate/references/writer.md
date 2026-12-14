# Writer

Run `scripts/write-rule.cjs` to write a rule source under `aidd_docs/rules/` and publish it to each host it targets.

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
| `$writer` | the absolute path of `scripts/write-rule.cjs`, next to the loaded `SKILL.md` |
| `$project_root` | the absolute path of the working directory, copied as the session reports it |
| `$host_ids` | the confirmed IDs from `hosts.md`, comma-separated |
| `$request` | the request below, as one JSON line; the quoted `JSON` markers keep the shell from changing it |

## Request

Fill it from the draft: each front matter key is a field, and `body` is the draft from its `# <title>` line.

`{"category":"01-standards","slug":"1-naming","description":"When naming code.","body":"# Naming\n- ...","nativeOptions":{"copilot":{"excludeAgent":"code-review"}}}`

| Field | Holds |
| --- | --- |
| `category`, `slug` | where the source goes, required |
| `description` | one line, required |
| `body` | the rule, starting with `# <title>`, required |
| `paths` | an array of globs, optional; absent means every file |
| `nativeOptions.<host>` | a per-rule field from the host docs in `hosts.md`; a host left out keeps its options, `{}` clears them |

## Options

| Option | Effect |
| --- | --- |
| `--input -` | Add or update: writes the source, then its copies; `--tools` required. |
| `--remove <category>/<slug>` | Remove: deletes the source, its copies and its index line; host config entries stay. |
| `--publish` | Republishes every source to its own `targets`. |
| `--tools` | Adds hosts to a source's `targets`, never removes one. |
| `--kilo-config <file>`, `--opencode-config <file>` | Names the project-relative config to edit when several of that host lack the glob; ask the user which, and pass it to both preview and apply. |
| `--plan` | Writes nothing; lists each file with `create`, `update` or `delete`. |
| `--force` | Pass it when the approved plan lists `conflicts`: overwrites those copies; without it, the writer refuses. |

With no Kilo config, the writer creates `.kilo/kilo.jsonc` with the `.kilo/rules/**/*.md` glob.

## Result

| Output | Meaning |
| --- | --- |
| `hosts` | after `--detect`, every installed host, supported here or not; `[]` when none |
| `files` | each path and its operation |
| `conflicts` | each copy the writer did not produce |
| `findings` | present only when a source under `aidd_docs/rules` is unreadable: `{path, message}` each, left untouched and skipped; tell the user to move it to a valid category or leave it |
| `error` | `{code, message}`; `code` is `USAGE`, `REFUSED`, `FILESYSTEM` or `INTERNAL`; a request that breaks the rule contract lists each finding as `path:line RULE-nn fix` |
| exit | `0` done, `1` refusal, `2` usage error, `3` filesystem error, `4` writer bug; any non-zero exit comes with `error` |
| non-zero exit | quote `error.message` to the user, then stop unless the action names another step |
