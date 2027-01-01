---
description: "A bare check starts the skill, reports the wrong command and writes nothing."
plugins: ["../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, Edit]
max_turns: 80
timeout_seconds: 900
---

check my project memory
