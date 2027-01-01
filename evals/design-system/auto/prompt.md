---
description: The design flow under --auto ends on the proposed work list, designing nothing.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-ui"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 100
timeout_seconds: 1800
---

Use the design system skill (aidd-orchestrator:08-design-system) in the current repository.

Request: --auto
