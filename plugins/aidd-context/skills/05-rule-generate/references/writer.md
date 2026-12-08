# Writer

Run `scripts/write-rule.cjs` to write a rule source under `aidd_docs/rules/` and publish it to each host it targets.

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
node "$validator" "$project_root/aidd_docs/rules/$category/$slug.md"
```

## Variables

| Variable | Value |
| --- | --- |
| `$writer` | the absolute path of `scripts/write-rule.cjs`, next to the loaded `SKILL.md` |
| `$validator` | the absolute path of `scripts/validate-rule.cjs`, next to the loaded `SKILL.md`; it prints one `path:line RULE-nn fix` per finding, nothing when clean |
| `$project_root` | the absolute path of the working directory, copied as the session reports it |
| `$host_ids` | the confirmed IDs from `hosts.md`, comma-separated |
| `$request` | the request below, as one JSON line; the quoted `JSON` markers keep the shell from changing it |

## Request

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
| `--force` | Overwrites each copy the plan lists in `conflicts`; without it, the writer refuses. |

With no Kilo config, the writer creates `.kilo/kilo.jsonc` with the `.kilo/rules/**/*.md` glob.

## Result

| Output | Meaning |
| --- | --- |
| `files` | each path and its operation |
| `conflicts` | each copy the writer did not produce |
| `error` | `{code, message}`; `code` is `USAGE`, `REFUSED`, `FILESYSTEM` or `INTERNAL` |
| exit | `0` done, `1` refusal, `2` usage error, `3` filesystem error, `4` writer bug; any non-zero exit comes with `error` |
