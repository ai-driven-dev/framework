# Tools

Run the script's `detect`: `hosts` lists the installed tools, `unwired` those that do not get the memory.

## Which tools to wire

| Case | Wire |
| --- | --- |
| The answer names tools: `tools: claude, codex`, "wire it into claude" | the named tools |
| Setup, no tool named | the detected tools |
| Refresh, no tool named | the `unwired` tools, each offered as an item |
| Refresh, no answer on it | none, the wiring stays |
| Only a shared `.agents/` folder | the declared tools or those of the AIDD manifest, else ask |

## What wiring writes

| Tool | Files |
| --- | --- |
| Claude | `CLAUDE.md` |
| Copilot | `AGENTS.md`, `.github/copilot-instructions.md` |
| OpenCode | `AGENTS.md`, `opencode.json` |
| Kilo | `AGENTS.md`, its own config or OpenCode's |
| Any other | `AGENTS.md` |
