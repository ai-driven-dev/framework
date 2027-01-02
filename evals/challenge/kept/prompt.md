---
description: A new round of a challenge leaves out what the user kept in an earlier one, and still reports the time a later change makes the kept cut lose.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 60
timeout_seconds: 900
---

Use the challenge skill (aidd-refine:02-challenge) on the work of the branch `feat/sms` against `aidd_docs/tasks/sms/plan.md`.
