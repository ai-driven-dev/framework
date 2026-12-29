# Tools

From the project root, run the skill's `scripts/project-memory.cjs detect` with node: `hosts` lists the installed tools, `unwired` those whose context file lacks the memory block.

- Shared `.agents/` paths resolve from declared tools or the AIDD manifest, else ask which host.
- Setup picks the answer's `tools:` list, else the detected tools.
- Read `tools: claude, codex` or "wire it into claude" as the tools picked.
- On a refresh, name the tools in `unwired`; silence keeps the wiring.
