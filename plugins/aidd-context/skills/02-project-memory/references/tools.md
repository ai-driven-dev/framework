# Tools

From the project root, run the skill's `scripts/project-memory.cjs detect` with node: `hosts` lists the installed tools, `unwired` those that do not get the memory: no memory block in their context file, or, for OpenCode and Kilo, no config entry loading it.

- Shared `.agents/` paths resolve from declared tools or the AIDD manifest, else ask which host.
- Setup picks the answer's `tools:` list, else the detected tools.
- Read `tools: claude, codex` or "wire it into claude" as the tools picked.
- On a refresh, name the tools in `unwired`; silence keeps the wiring.
- Name every file wiring writes: the tool's context file, and for OpenCode and Kilo their own config too.
