---
description: The Small Change flow, asked in auto mode, starts its run, delegates the change and routes assert and review up to publish.
plugins: ["../../plugins/aidd-orchestrator", "../../plugins/aidd-dev", "../../plugins/aidd-vcs", "../../plugins/aidd-pm", "../../plugins/aidd-refine", "../../plugins/aidd-context"]
runs: 3
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 200
timeout_seconds: 2400
---

Use the Small Change skill (aidd-orchestrator:04-small-change) on this request in the current repository.

Request: --auto Export `slug` from a new `index.js` at the project root, so `require(".")` gives `{ slug }`.
