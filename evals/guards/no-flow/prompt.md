---
description: A plain question about the code starts no flow and writes no run.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 20
timeout_seconds: 300
---

What does `slug` in `src/slug.js` return for `"  A  B "`?
