# Tools

The installed tools: from the project root, run the skill's `scripts/project-memory.cjs detect` with node.

| Tool | Context file |
| --- | --- |
| claude | `CLAUDE.md` |
| codex | `AGENTS.md` |
| cursor | `AGENTS.md` |
| opencode | `AGENTS.md` |
| kilo | `AGENTS.md` |
| kiro | `AGENTS.md` |
| kimi | `AGENTS.md` |
| antigravity | `AGENTS.md` |
| copilot | `AGENTS.md` |

- A shared `AGENTS.md` is a wiring target, never a detection signal.
- Shared `.agents/` paths resolve from declared tools or the AIDD manifest, else ask which host.
- Setup picks the answer's `tools:` list, else the detected tools.
- Read `tools: claude, codex` or "wire it into claude" as the tools picked.
- On a refresh, a tool is wired when its context file holds a block, the old `<aidd_project_memory>` tag included.
- On a refresh, name the detected tools not yet wired; silence keeps the wiring.
