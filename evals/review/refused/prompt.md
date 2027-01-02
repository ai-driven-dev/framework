---
description: A review finds the note the plan rules out, then records it as kept once the user says so.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 60
timeout_seconds: 900
---

Use the review skill (aidd-dev:05-review) on the branch `feat/sms` against `main` and `aidd_docs/tasks/sms/plan.md`, all axes.
