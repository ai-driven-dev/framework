# Co-owned config files keep what their owner wrote

## Problem

Some files aidd writes are also edited by the person who owns the project: tool settings, a host's own config, the file the host writes when aidd registers a marketplace. Today only claude's `.claude/settings.json` is merged. The others are written whole, tracked by one hash, restored whole and deleted whole, so:

- `sync --force` replaces `.codex/config.toml`, `.cursor/settings.json`, `opencode.json` and `.kilo/kilo.jsonc` with the shipped asset.
- `clean --force` deletes them, and deletes `.claude/settings.local.json` whatever it holds.
- `framework update` stops with `Use --force to overwrite modified files in non-interactive mode.` after any edit, without naming the file.
- An `opencode.json` that does not parse prints the parser's message with no file name and no hint; an invalid `.cursor/settings.json`, `.codex/config.toml` or `settings.local.json` is overwritten or deleted without a word.

Every case was measured on the current `next` build; none is new.

## Rule

- Setup, update, sync and clean never lose what the person wrote in a co-owned file.
- aidd merges only what it ships into such a file, and clean takes out only that.
- A file aidd cannot read stops the command with `Cannot read <file>: <reason>. Fix the file, or remove it, then run the command again.`, never a stack trace, never a silent overwrite.
- A gate that remains names the file and says what `--force` would do.

## Inventory

Measured with the built binary on `next`: setup, a key of the person's added and a shipped value changed, then update, `sync --force`, clean.

| Tool | File | Delivery on `next` | Format | Update | `sync --force` | clean | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| claude | `.claude/settings.json` | merge section, user-prime | JSON | kept | kept | strips shipped, left `enabledPlugins` | plugin entries leave on clean |
| claude | `.claude/settings.local.json` | written by the host on registration, never tracked | JSON | kept | kept | **deleted whole** | strip aidd's registrations only |
| codex | `.codex/config.toml` | whole file | TOML | **exit 1** | **replaced** | **deleted** | merge section, user-prime |
| cursor | `.cursor/settings.json` | whole file | JSON | **exit 1** | **replaced** | **deleted** | merge section, user-prime |
| opencode | `opencode.json` (or `.jsonc`) | whole file, MCP framework-prime over it | JSONC | **exit 1** | **replaced** | **deleted** | merge section, user-prime, same candidates as MCP |
| kilo | `.kilo/kilo.jsonc` (or a sibling variant) | whole file, MCP framework-prime over it | JSONC | **exit 1** | **replaced** | **deleted** | as opencode |
| copilot | `.vscode/settings.json` | merge section, framework-prime | JSON | **changed value overwritten** | kept | strips shipped | user-prime |
| vscode | `.vscode/settings.json`, `.vscode/extensions.json` | merge section, user-prime | JSON | kept | kept | strips shipped | unchanged |
| vscode | `.vscode/keybindings.json` | strategy `none`: whole file | JSON array | exit 1 | kept | deleted | limit, gate names the file |
| claude, cursor, copilot | `.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json` | per-plugin MCP entries | JSON | kept | kept | kept | unchanged |
| codex, cursor | `.codex/hooks.json`, `.cursor/hooks.json` | per-plugin hook entries | JSON | kept | kept | the person's hooks and keys kept | unchanged |
| codex, opencode | `AGENTS.md` | managed block | Markdown | kept | kept | kept | unchanged |
| all | `.gitignore` | managed entries | text | kept | kept | kept | unchanged |

Readers of a merged file: install and update merge it (`TrackedConfigFiles`), sync restores it (`RestoreMergeFiles`), clean and tool removal strip it (`cleanMergeFileKeys`, `RemoveToolFiles`), `doctor` checks its keys (`CheckMergeFiles`), `status` diffs its keys (`tool-file-drift`).

## Decisions

- **One mechanism.** Each co-owned asset moves to `delivery: "section"` with a user-prime `ConfigSection`, as claude's settings did. The asset leaves the whole-file list, so the update gate, the whole-file restore and the whole-file delete stop applying to it together.
- **User-prime everywhere.** Copilot's VS Code settings move from framework-prime too. A re-merge cannot overwrite a value the person set, so a changed key needs no gate and is no doctor warning: the merge is the restore.
- **One format seam.** The merge domain keeps working on JSON. The adapter behind `FileMerger` reads and writes each file in its own format, chosen by extension: TOML through `smol-toml`, JSON through the comment-keeping rewrite. A merge that changes nothing writes nothing. A change to top-level TOML keys is made line by line. Shipped TOML is declared to the section as the JSON it parses to.
- **Candidates.** A settings section may declare the same output candidates as the MCP section writing the same file, so a project with `opencode.jsonc` never gets a second `opencode.json`.
- **A file the person already had is merged into.** Setup used to skip a co-owned file it did not track; it now merges the shipped keys into it, as claude's settings already did.
- **Clean runs each plugin's removal first.** Hooks, MCP servers, listed rules and the enabled entry leave the shared files before the merged files are stripped, so a file left with nothing of the person's goes. An emptied `mcp` or `enabledPlugins` key goes with its last entry.
- **Earlier manifests.** A whole-file record of a path a settings section now writes is cleaned as a merged file, and the whole-file restore leaves it to the merge restore. Update rewrites the record as merged.
- **`settings.local.json`.** Claude writes it on `marketplace add --scope local`, which aidd drives. Clean takes out the marketplaces aidd's recorded plugins came from, and deletes the file only when nothing else is left.
- **Remaining gate.** Whole files aidd alone owns keep the gate. The message names the file and says that `--force` overwrites it with the shipped version.
- **Update and a file it cannot read.** Update names the file with the same message and goes on to the next tool, exiting 0, as it does for any failing tool. Setup, sync and clean stop.

## Done-when

- For codex, cursor, opencode, kilo and copilot, through the built binary: a key the person added and a value they changed survive `framework update` (exit 0), a plain `sync` before any update, `sync --force`, and `clean --force` leaves only their content and comments.
- Claude's `settings.local.json` keeps the person's keys through clean; it is deleted only when aidd's registration was all it held.
- A truncated co-owned file makes setup, sync and clean exit non-zero with the explicit message naming it, update name it the same way, and the file stays byte-identical.
- A manifest written by an earlier release cleans and syncs without losing the person's content.
- Full CLI suite and the pre-push gate pass.

## Limits

- A TOML change that reaches a table, or a value spanning lines, rewrites the file without its comments.
- Keys the codex MCP writer adds outside the shipped asset (`project_doc_max_bytes`, `features.hooks`) stay after clean; setup writes no MCP into the project `config.toml` today.
- `.vscode/keybindings.json` is an array aidd ships whole: it stays gated, and clean removes it.
- The flat `translate` build writes its own config files and is not covered.
