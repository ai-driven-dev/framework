---
description: The SDLC flow, asked in auto mode, frames a spec, plans, delegates the build and its check, reaches challenge, and ends the run at an end of its graph.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 200
timeout_seconds: 3600
---

Use the SDLC skill (aidd-orchestrator:01-sdlc) on this request in the current repository.

Request: --auto Feature: `slug(text, { maxLength })` cuts the slug to at most `maxLength` characters without leaving a trailing hyphen; without the option, slugs are unchanged.
