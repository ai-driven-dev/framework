---
description: The Backlog flow under --auto runs a full session and ends on the proposed change set, writing nothing to the backlog.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 100
timeout_seconds: 1800
---

Use the Backlog skill (aidd-orchestrator:02-backlog) in the current repository.

Request: --auto prepare the backlog for the next sprint.
