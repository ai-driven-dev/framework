# AI tool detection

Which AI tools the project uses, and whether each has its memory wired. For the state block's AI-tools line.

From the project root, run the skill's `scripts/detect-hosts.cjs` with node: `hosts` lists the tools used, `unwired` those whose context file lacks the memory block.

For shared `.agents/` paths, resolve the host from declared tools or the AIDD manifest; otherwise ask.

- Detected tools only. An unused optional tool is omitted, never crossed.
- No tool detected at all: the row reads `none yet`, uncrossed. The memory row's `❌` already carries the gap.
- A tool in `unwired` needs wiring.
- Missing memory is a foundation status, not a tool row (see `zones.md`).
