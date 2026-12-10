# Plan: co-owned config files

Spec: `spec.md`. Each phase starts with a test that fails for the reason it names, ends green, and is one commit.

## Phase 1: cursor settings merge

- e2e, built binary, `describe.each` over the co-owned files: a user key survives update (exit 0), `sync --force`, and clean leaves only the user key. Cursor row first.
- Profile: `.cursor/settings.json` becomes `delivery: "section"` with a user-prime `ConfigSection`.

## Phase 2: opencode and kilo merge, candidates and comments

- Rows for `opencode.json` and `.kilo/kilo.jsonc`, plus a project holding only `opencode.jsonc`, plus a comment that survives.
- `ConfigSection` takes the MCP section's output candidates; install, restore and clean resolve the path through them.
- The merge adapter writes JSON through a comment-keeping rewrite and skips a write that changes nothing.

## Phase 3: codex TOML merge

- Row for `.codex/config.toml`, plus a truncated file refused by name.
- The merge adapter reads and writes `.toml` through `smol-toml`; `FileMerger` gains reading and writing a config file as JSON, used by every merge-file reader.
- The codex profile declares its shipped TOML as the JSON it parses to.

## Phase 4: manifests from the previous release

- e2e: setup with the previous build's manifest shape (path in `files` only), then clean keeps the user key.
- Clean and tool removal treat a whole-file path that a settings section writes as a merged file.

## Phase 5: claude settings.local.json

- Unit and e2e: a user key in the file survives clean; aidd's marketplace entry goes; an emptied file is deleted; an invalid file is refused by name.

## Phase 6: explicit errors and the remaining gate

- An invalid co-owned file in each format stops setup, update, sync and clean with the named message, file byte-identical.
- Both `Use --force` sites name the file and what `--force` does.

## Gates

- `cd cli && pnpm test --maxWorkers=4`
- `pnpm exec lefthook run pre-push`
- Sandbox smoke per tool, report in the scratchpad.
