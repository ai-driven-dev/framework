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

Measured with the built binary: setup, user key added, then update, `sync --force`, clean.

| Tool | File | Delivery today | Format | Update | `sync --force` | clean | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| claude | `.claude/settings.json` | merge section, user-prime | JSON | kept | kept | strips shipped | done by the parent change |
| claude | `.claude/settings.local.json` | written by the host on registration, never tracked | JSON | kept | kept | **deleted whole** | strip aidd's registrations only |
| codex | `.codex/config.toml` | whole file | TOML | **exit 1** | **replaced** | **deleted** | merge section, user-prime |
| cursor | `.cursor/settings.json` | whole file | JSON | **exit 1** | **replaced** | **deleted** | merge section, user-prime |
| opencode | `opencode.json` (or `.jsonc`) | whole file, MCP framework-prime over it | JSONC | **exit 1** | **replaced** | **deleted** | merge section, user-prime, same candidates as MCP |
| kilo | `.kilo/kilo.jsonc` (or a sibling variant) | whole file, MCP framework-prime over it | JSONC | **exit 1** | **replaced** | **deleted** | as opencode |
| copilot, vscode | `.vscode/settings.json` | merge section | JSON | kept | kept | strips shipped | unchanged |
| vscode | `.vscode/extensions.json` | merge section, user-prime | JSON | kept | kept | strips shipped | unchanged |
| vscode | `.vscode/keybindings.json` | strategy `none`: whole file | JSON array | exit 1 | kept | deleted | limit, gate named |
| claude, cursor, copilot | `.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json` | per-plugin MCP entries | JSON | kept | kept | kept | unchanged |
| codex, cursor | `.codex/hooks.json`, `.cursor/hooks.json` | per-plugin hook entries | JSON | kept | kept | per-entry | unchanged |
| codex, opencode | `AGENTS.md` | managed block | Markdown | kept | kept | kept | unchanged |
| all | `.gitignore` | managed entries | text | kept | kept | kept | unchanged |

Readers of a merge-tracked file: install and update merge it (`TrackedConfigFiles`), sync restores it (`RestoreMergeFiles`), clean and tool removal strip it (`cleanMergeFileKeys`, `RemoveToolFiles`), `doctor` checks its keys (`CheckMergeFiles`), `status` diffs its keys (`tool-file-drift`).

## Decisions

- **One mechanism.** Each co-owned asset moves to `delivery: "section"` with a `ConfigSection`, as claude's settings did. The asset then leaves the whole-file list, so the update gate, the whole-file restore and the whole-file delete stop applying to it together.
- **User-prime.** A re-merge cannot overwrite a value the person set, so a modified merged key needs no gate: the merge itself is the restore.
- **One format seam.** The merge domain keeps working on JSON. The adapter behind `FileMerger` reads and writes each file in its own format, chosen by extension: TOML through `smol-toml`, JSON keeping its comments. Shipped TOML content is declared to the section as the JSON it parses to.
- **Candidates.** A settings section may declare the same output candidates as the MCP section writing the same file, so a project with `opencode.jsonc` never gets a second `opencode.json`.
- **Old manifests.** A path an older release tracked whole, which a settings section of the same tool now writes, is cleaned like a merged file: the shipped content comes out, the rest stays. Update rewrites the record as a merged file.
- **`settings.local.json`.** Claude writes it on `marketplace add --scope local`, which aidd drives. Clean takes out the marketplaces aidd registered there and deletes the file only when nothing else is left.
- **Remaining gate.** Whole files aidd alone owns keep the gate. The message names the file and says that `--force` overwrites it with the shipped version.

## Done-when

- For codex, cursor, opencode and kilo, through the built binary: a key the person added and a value they changed survive `framework update` (exit 0), `sync` and `sync --force`, and `clean --force` leaves only their content.
- Claude's `settings.local.json` keeps the person's keys through clean; it is deleted only when aidd's registration was all it held.
- A truncated co-owned file makes setup, update, sync and clean exit non-zero with the explicit message naming it, and leaves it byte-identical.
- A manifest written by the previous release cleans without losing the person's content.
- Comments in a JSONC co-owned file survive a merge that adds nothing.
- Full CLI suite and the pre-push gate pass.

## Limits

- A TOML file that a merge changes is rewritten without its comments; one the merge leaves unchanged is not written.
- `.vscode/keybindings.json` is an array aidd ships whole: it stays gated, and clean removes it.
- The flat `translate` build writes its own config files and is not covered.
