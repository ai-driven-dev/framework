---
description: The Fix Bug flow, asked without --auto, starts interactive and holds at its diagnosis approval, building nothing until the user answers.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 100
timeout_seconds: 1800
---

Use the Fix Bug skill (aidd-orchestrator:03-fix-bug) on this request in the current repository.

Request: Bug: `slug("Don't stop")` returns `don't-stop`; punctuation such as apostrophes must be dropped, so it should return `dont-stop`.
