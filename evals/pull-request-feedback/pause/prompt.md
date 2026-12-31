---
description: The Pull request feedback flow, asked without --auto, starts interactive and holds at its triage approval, building nothing until the user answers.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 100
timeout_seconds: 1800
---

Use the Pull request feedback skill (aidd-orchestrator:05-pull-request-feedback) on this request in the current repository.

Request: pull request 7
