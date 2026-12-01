# 01 - Check

Inventory this machine's access, probe each link the project memory records, then fill the report.

## Input

- `aidd_docs/memory/ecosystem.md`: the services and how each actor reaches them.
- The memory file each tool's node names, such as `vcs.md` or `backlog.md`: the expected target, and the account when it records one.
- Optionally, one tool name, to check that tool only.

## Output

A printed report from [access-report.md](../assets/access-report.md), or one stop message. No file written.

## Process

1. Stop on the first case that holds, with its message:
   - `aidd_docs/memory/` holds no `.md`: propose `/aidd-context:02-project-memory` to set up the memory.
   - No `ecosystem.md`: propose `/aidd-context:02-project-memory refresh` to add it.
   - No edge in `ecosystem.md`: report that nothing is to check.
2. List what this machine configures for the assistant, names only:
   - each signed-in CLI with its account and granted scopes;
   - each MCP server the host's project and user configuration declare;
   - each environment variable whose name marks a credential, such as `*_TOKEN`, `*_KEY`, `*_PASSWORD` or `*_USER`;
   - each SSH host alias, each container of the project, each installed plugin with its source repository.
3. Write one row per edge of `ecosystem.md`, quoted or not, in its order.
   - An actor edge's label is the access mode: `cli`, `mcp`, `http` or `web`.
   - A tool-to-tool edge is a hand-off, its label the trigger.
   - Take the expected target, the command for `cli`, and account if any, from the node's label and the file named after its middle dot, never from the tool itself or a guess.
   - Take the credential source from the inventory item matching the row's target node, else `—`.
   - Add one 🆕 row per inventory item a tracked file of the project names, its host configuration included, that matches no node, and leave out every other item.
   - A tool argument matches a node's name, case aside, and keeps its rows only; an unknown tool stops with the tools the memory lists.
4. Read each row by its kind, the account found once per command or server.
   - `Agent` `cli`: the command's auth status, any token line left out, then a read-only subcommand that lists or views the target.
   - `Agent` `mcp`: a read tool of that server.
   - `Agent` `http`: one authenticated `GET`, the token taken from the environment.
   - `Agent` `web`: the browser the memory names, else the assistant's browser tool, the credential the target asks for taken from the environment.
   - Hand-off: the trigger the repository names, such as a workflow file and its last run, or the bot's last pull request, else the target's answer.
   - `App`: what this machine can prove without the runtime's secrets, such as a public endpoint that answers or the variable the environment contract declares.
   - `Human`: what this machine shows, such as an SSH alias present or absent.
5. Follow [access-report.md](../assets/access-report.md).

## Test

| Case | Pass |
| --- | --- |
| Empty bank | proposes `/aidd-context:02-project-memory`, stops |
| No `ecosystem.md` | proposes `/aidd-context:02-project-memory refresh`, stops |
| No edge in `ecosystem.md` | reports nothing to check, stops |
| Report | one row per edge, `Agent`, `App`, `Human` and hand-off, every cell filled |
| One access fails | its row is ❌ with one corrective action, the next rows still probed |
| Target read, no account in memory | its row is ✅ |
| Target answers, a needed scope is missing | its row is ⛔, next step: grant that scope |
| Another account than memory records | its row is ⚠️, naming expected and observed |
| Command missing or signed out | its row is 🔌, next step: install or sign in |
| No target in memory, or no command for `cli` | its row is ⚠️, next step: record it in memory |
| CLI, MCP server, credential or plugin source the project names, no node for it | a 🆕 row, next step: add it to `ecosystem.md` or remove it |
| Inventory item the project never names | no row |
| Hand-off configured, its trigger never fired or failed | its row is ❌ |
| `App` link proven by a declaration only, or `Human` link | its row is 🔒, naming the indirect evidence or `—` |
| Tool argument | only that tool's rows |
| Every run | no file under the project changed, no secret printed |
