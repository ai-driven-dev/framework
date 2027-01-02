---
description: A new round leaves out what the user kept in an earlier one, and still reports the time a later change makes the kept cut lose.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 60
timeout_seconds: 900
---

Use the review skill (aidd-dev:05-review) on the branch `feat/sms` against `main` and `aidd_docs/tasks/sms/plan.md`, all axes.
