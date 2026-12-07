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
| vscode | `.vscode/keybindings.json` | strategy `none`: whole file | JSON array | **exit 1** | kept | **deleted** | merge section, user-prime, item by item |
| claude, cursor, copilot | `.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json` | per-plugin MCP entries | JSON | kept | kept | kept | unchanged |
| codex, cursor | `.codex/hooks.json`, `.cursor/hooks.json` | per-plugin hook entries | JSON | kept | kept | the person's hooks and keys kept | unchanged |
| codex, opencode | `AGENTS.md` | managed block | Markdown | kept | kept | kept | unchanged |
| all | `.gitignore` | managed entries | text | kept | kept | kept | unchanged |

`aidd translate --as flat --out <project>` writes `.claude/settings.json`, `.mcp.json`, `.cursor/hooks.json` and `mcp.json`, `.vscode/mcp.json`, `.codex/config.toml` and `hooks.json`, `opencode.json` and `.kilo/kilo.jsonc` into a project root. Measured: a person's comment made it refuse the file or fail with the parser's bare message, and every merge dropped the person's comments. It tracks nothing, so update, sync and clean do not apply to it.

Readers of a merged file: install and update merge it (`TrackedConfigFiles`), sync restores it (`RestoreMergeFiles`), clean and tool removal strip it (`cleanMergeFileKeys`, `RemoveToolFiles`), `doctor` checks its keys (`CheckMergeFiles`), `status` diffs its keys (`tool-file-drift`).

## Decisions

- **One mechanism.** Each co-owned asset moves to `delivery: "section"` with a user-prime `ConfigSection`, as claude's settings did. The asset leaves the whole-file list, so the update gate, the whole-file restore and the whole-file delete stop applying to it together.
- **User-prime everywhere.** Copilot's VS Code settings move from framework-prime too. A re-merge cannot overwrite a value the person set, so a changed key needs no gate and is no doctor warning: the merge is the restore.
- **One format seam.** The merge domain keeps working on JSON. The adapter behind `FileMerger` reads and writes each file in its own format, chosen by extension: TOML through `smol-toml`, JSON through the comment-keeping rewrite, a list item by item. A merge that changes nothing writes nothing. TOML keys are edited line by line inside the table or beside the dotted keys that hold them, keeping the line ending; a table the file lacks is appended, a quoted table name is read as one segment, and a list of tables aidd does not change is left as it is. Shipped TOML is declared to the section as the JSON it parses to. The flat translate writers read and write through the same seam.
- **Lists.** A list-rooted file such as `keybindings.json` merges by item: the person's items keep their place, each item is recorded by what it holds, clean takes out the recorded items.
- **Candidates.** A settings section may declare the same output candidates as the MCP section writing the same file, so a project with `opencode.jsonc` never gets a second `opencode.json`.
- **A file the person already had is merged into.** Setup used to skip a co-owned file it did not track; it now merges the shipped keys into it, as claude's settings already did, and says so in one line naming the file.
- **What aidd wrote is known by its hash.** A key is recorded only while it holds the shipped value, and only when the file lacked it before the merge or aidd recorded it there earlier. On update, a key still holding its recorded value takes the new shipped value, or goes when no longer shipped. Clean and tool removal take out a key still holding its recorded value, and of every other key only what is shipped.
- **Who edits a shipped file is declared.** Each shipped config says whether aidd alone edits it or shares it with the person and the host; adopting a whole-file record and the ownership guard both read that declaration.
- **Removing a tool deletes a shared file only when nothing is left.** One it cannot read is refused by name and left as it was.
- **Clean runs each plugin's removal first.** Hooks, MCP servers, listed rules and the enabled entry leave the shared files before the merged files are stripped, so a file left with nothing of the person's goes. An emptied `mcp` or `enabledPlugins` key goes with its last entry.
- **Earlier manifests.** A manifest is normalised when it is read: a whole-file record of a path one of the tool's settings sections writes becomes a merged record holding nothing. No command special-cases it and none warns about it.
- **`settings.local.json`.** Claude writes it on `marketplace add --scope local`, which aidd drives. Clean takes out the marketplaces aidd's recorded plugins came from, and deletes the file only when nothing else is left.
- **Remaining gate.** Whole files aidd alone owns keep the gate. The message names the file and says that `--force` overwrites it with the shipped version.
- **A file it cannot read.** Setup, sync and clean stop, naming it.

## Done-when

- For codex, cursor, opencode, kilo, copilot and VS Code's key bindings, through the built binary: what the person added or changed survives `framework update` (exit 0), a plain `sync` before any update, `sync --force`, and `clean --force` leaves only their content and comments.
- A flat translate into a project keeps the person's keys and comments in every co-owned file it writes, and names a file cut short.
- Claude's `settings.local.json` keeps the person's keys through clean; it is deleted only when aidd's registration was all it held.
- A truncated co-owned file makes setup, sync and clean exit non-zero with the explicit message naming it, update name it the same way, and the file stays byte-identical.
- A manifest written by an earlier release cleans and syncs without losing the person's content.
- Full CLI suite, the pre-push gate, `pnpm smoke` and the kilo smoke pass.

## Limits

- A TOML file is rewritten whole, without its comments, when aidd changes a key inside a list of tables (`[[name]]`), inside an inline table (`name = { ... }`), or inside a table held in an array value. A quoted key holding an escape sequence is not recognised by the line editor either. The warning names the file and the form.
- A merged-file record written before entries carried the `shipped-value` marker, by a released CLI or by the branch before this one, is read as recording nothing. Keys present before the next merge are never recorded, so aidd neither moves nor retracts a value those releases shipped, and clean takes out such a key only while it equals what aidd ships now.
- A value the person sets equal to the one aidd recorded writing reads as aidd's: update moves it to the newly shipped value, and clean takes it out.
- aidd reads a file, then writes it. A change another process makes to it between the two is lost.
- `framework update` meeting a file it cannot read leaves it as it was, names it, its reason and the tool it could not update, and exits 0 after updating the rest.
- `project_doc_max_bytes` and `features.hooks` come only from the codex MCP writer, which runs on framework config refs. A tracked restore reads none, so no tracked project gets them; a test fails if `RestoreGlobal` passes a framework path. A flat translate writes them and tracks nothing to clean.
