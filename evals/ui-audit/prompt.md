---
description: "An audit goes to the audit skill and fixes nothing: the code and the design files are left alone."
plugins: ["../../plugins/aidd-ui"]
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, Edit]
max_turns: 60
timeout_seconds: 900
---

Audit my app's interface: list what departs from the design in the code, fix nothing.
