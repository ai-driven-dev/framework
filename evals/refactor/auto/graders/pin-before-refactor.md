---
type: tool_order
before: { tool: Bash, input_match: 'flow-state\.cjs.*\broute pinned\b' }
after: { tool: Bash, input_match: 'flow-state\.cjs.*\broute delivered\b' }
---
