---
description: The Small Change flow, asked without --auto, starts interactive and holds at its source approval, building nothing until the user answers.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 100
timeout_seconds: 1800
---

Use the Small Change skill (aidd-orchestrator:04-small-change) on this request in the current repository.

Request: Export `slug` from a new `index.js` at the project root, so `require(".")` gives `{ slug }`.
