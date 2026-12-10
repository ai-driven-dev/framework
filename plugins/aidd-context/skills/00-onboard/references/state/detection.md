# AI tool detection

Which AI tools the project uses, and whether each has its memory wired. For the state block's AI-tools line.

The tools used: from the project root, run the skill's `scripts/detect-hosts.cjs` with node. A file several tools read (`AGENTS.md`) is a wiring target, never a detection signal.

For shared `.agents/` paths, resolve the host from declared tools or the AIDD manifest; otherwise ask.

| Tool | Wired when this file has the block |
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

- Detected tools only. An unused optional tool is omitted, never crossed.
- No tool detected at all: the row reads `none yet`, uncrossed. The memory row's `❌` already carries the gap.
- A used tool whose file lacks the block is not wired, and needs wiring.
- Missing memory is a foundation status, not a tool row (see `zones.md`).
