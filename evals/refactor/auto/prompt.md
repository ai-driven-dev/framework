---
description: The Refactor flow, asked in auto mode on a cleanup, pins the slug behavior with a test first, refactors under it, delegates the build and its review, and ends the run at an end of its graph.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 200
timeout_seconds: 3600
---

Use the Refactor skill (aidd-orchestrator:06-refactor) on this request in the current repository.

Request: --auto Cleanup of `src/slug.js`: extract the word splitting into a named helper, keeping `slug(text)` exactly as it behaves today.
