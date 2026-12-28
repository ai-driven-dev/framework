---
description: The Fix Bug flow, asked in auto mode, starts its run before delegating, has the executor fix the bug with a test, and ends the run at an end of its graph.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 200
timeout_seconds: 2400
---

Use the Fix Bug skill (aidd-orchestrator:03-fix-bug) on this request in the current repository.

Request: --auto Bug: `slug("Don't stop")` returns `don't-stop`; punctuation such as apostrophes must be dropped, so it should return `dont-stop`.
