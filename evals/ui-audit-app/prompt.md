---
description: "An audit compares the app's captures to the design: it names the part missing, the colour and the space that differ, and leaves alone the state that matches."
plugins: ["../../plugins/aidd-ui"]
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, Edit]
max_turns: 60
timeout_seconds: 900
---

My home screen is built and its pictures are saved. Check that the app looks like its design, and write the report to aidd_docs/tasks/home-check/report.md.
