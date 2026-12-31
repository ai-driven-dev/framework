---
description: The Refactor flow, asked without --auto, starts interactive and holds at its scope approval, building nothing until the user answers.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 100
timeout_seconds: 1800
---

Use the Refactor skill (aidd-orchestrator:06-refactor) on this request in the current repository.

Request: Cleanup of `src/slug.js`: extract the word splitting into a named helper, keeping `slug(text)` exactly as it behaves today.
