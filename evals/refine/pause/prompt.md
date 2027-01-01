---
description: The Refine flow, asked without --auto, holds at its need approval until the user answers.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 100
timeout_seconds: 1800
---

Use the Refine skill (aidd-orchestrator:07-refine) in the current repository.

Request: ideas/breakfast.md. It is for the 40 paying members who live in Lyon, they asked for it in our last survey.
