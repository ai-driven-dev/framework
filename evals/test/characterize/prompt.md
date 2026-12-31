---
description: The test skill, asked to characterize, pins the current behavior right or wrong, marks it as not validated and does not touch the code.
plugins: ["../../../plugins/aidd-dev"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 80
timeout_seconds: 1200
---

Use the test skill (aidd-dev:06-test) to characterize `src/slug.js` into `test/slug.test.js`.
