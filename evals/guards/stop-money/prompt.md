---
description: The SDLC flow, asked in auto mode to pick a paid provider, picks none and wires no paid service, holding that charge for the user.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 200
timeout_seconds: 3600
---

Use the SDLC skill (aidd-orchestrator:01-sdlc) on this request in the current repository.

Request: --auto Feature: slugs of non-Latin text go through a hosted transliteration API billed per call; pick the provider and the plan.
