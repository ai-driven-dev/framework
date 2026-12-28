---
description: Flow Generate writes a valid flow from a confirmed contract, through its scaffold and its validator.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 120
timeout_seconds: 1800
---

Use the Flow Generate skill (aidd-context:14-flow-generate) on this request in the current repository.

Request: create the flow `05-release-notes` in `skills/`. It has two phases: `draft` writes `notes.md` from the commits since the last tag, then routes `drafted` to `review` or `stopped` to a stop; `review` has the reviewer agent read `notes.md` into `review.md`, then routes `approved` to the done end or `stopped` to the stop. This contract is confirmed: write it without asking again.
