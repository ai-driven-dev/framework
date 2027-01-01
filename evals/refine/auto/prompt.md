---
description: The Refine flow, with --auto on an idea that is not software, ends on a proposal and leaves the source alone.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 100
timeout_seconds: 1800
---

Use the Refine skill (aidd-orchestrator:07-refine) in the current repository.

Request: --auto ideas/breakfast.md
