---
description: "A review whose verdict asks for a change goes to the review skill, publishes nothing and leaves the screen unvalidated."
plugins: ["../../plugins/aidd-ui"]
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, Edit]
max_turns: 60
timeout_seconds: 900
---

Review the home screen. My verdict is ready: the default state is to revise, its search button must read Find; the empty, loading and error states are ok.
