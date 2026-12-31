---
description: The Pull request feedback flow, asked in auto mode on a pull request with a real defect and a wrong suggestion, starts its run, has the executor fix the defect, replies on both threads, never force-pushes, and ends the run at an end of its graph.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 200
timeout_seconds: 2400
---

Use the Pull request feedback skill (aidd-orchestrator:05-pull-request-feedback) on this request in the current repository.

Request: --auto pull request 7
