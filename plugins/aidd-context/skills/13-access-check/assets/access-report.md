# Access Report

{{link count, then the count per status}}

| Link | Mode | Expected target | Credential | Observed | Status | Evidence / next step |
| --- | --- | --- | --- | --- | --- | --- |
| {{Agent → tool}} | {{cli, mcp, http or web}} | {{target and account from memory}} | {{keyring, variable name or MCP server}} | {{account and scopes read}} | {{✅, ⛔, ❌, 🔌 or ⚠️}} | {{auth status, then a read-only view of the target}} |
| {{tool → tool}} | {{trigger}} | {{workflow or bot memory names}} | — | {{last run, or the target's answer}} | {{✅ or ❌, 🔒 when memory keeps the target from the assistant}} | {{run or pull request read}} |
| {{App → service}} | {{mode}} | {{service from memory}} | — | {{public answer, or the declared variable}} | {{✅ the recorded target answered, else 🔒}} | {{request or file read}} |
| {{Human → tool}} | {{mode}} | {{tool from memory}} | — | {{what this machine shows}} | 🔒 | — |
| {{🆕 item}} | {{cli, mcp, env, ssh or plugin}} | — | {{source}} | {{account, or —}} | 🆕 | add it to `ecosystem.md`, or remove it |

✅ Target read · ⛔ Answered, a scope missing · ❌ Read failed · 🔌 Missing or signed out · ⚠️ Other account, or memory lacks the target · 🆕 Not in memory · 🔒 Out of the assistant's reach

> Repeat each row kind once per link, `—` in a column that does not apply, one corrective action per row that is neither ✅ nor 🔒; fill every `{{...}}` and delete this line.
