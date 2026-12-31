# Tools

Run the script's `detect`: `hosts` lists the installed tools, `unwired` those that do not get the memory.

- Shared `.agents/` paths resolve from declared tools or the AIDD manifest, else ask which host.
- Setup picks the answer's `tools:` list, else the detected tools.
- Read `tools: claude, codex` or "wire it into claude" as the tools picked.
- On a refresh, name the tools in `unwired`; silence keeps the wiring.
- Name every file wiring writes: `CLAUDE.md` for Claude, `AGENTS.md` for any other tool, with `.github/copilot-instructions.md` for Copilot and the tool's own config for OpenCode and Kilo.
