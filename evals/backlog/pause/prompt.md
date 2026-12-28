---
description: The Backlog flow, asked without --auto, holds at the change set approval, writing nothing until the user answers.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 100
timeout_seconds: 1800
---

Use the Backlog skill (aidd-orchestrator:02-backlog) in the current repository.

Request: prepare the backlog for the next sprint.
