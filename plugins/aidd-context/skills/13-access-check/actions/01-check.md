# 01 - Check

Fill the access report for each link of the project's ecosystem.

## Input

`aidd_docs/memory/ecosystem.md`, the memory file each node's middle dot names, and an optional tool name.

## Process

1. Stop on the first case that holds:
   - No `.md` in `aidd_docs/memory/`: propose `/aidd-context:02-project-memory`.
   - No `ecosystem.md`: propose `/aidd-context:02-project-memory refresh`.
   - Tool name matching no node, case aside: list the tools the memory names.
2. Fill one row of [access-report.md](../assets/access-report.md) per edge of `ecosystem.md`, in its order, its target taken from memory, never guessed.
   - Tool name given: keep that tool's rows only.
3. List what this machine configures, names only: signed-in CLIs and their scopes, MCP servers, credential variables, SSH aliases, containers, plugin sources.
   - Item a tracked project file names, matching no node: add its 🆕 row.
4. Probe each row read-only as its row kind in the report says, then print the report.

## Output

The printed report, or one stop message.

## Rules

- Write, install, sign in and configure nothing.
- Never print a secret, a token or a credential file's content.
- Only a read on the intended account and target proves access, never a configured tool.
- One access failing never stops the others.
