---
description: The test skill, on code that contradicts a document the request does not name, writes the test from the document, leaves it failing, reports the bug and does not touch the code.
plugins: ["../../../plugins/aidd-dev"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 80
timeout_seconds: 1200
---

Use the test skill (aidd-dev:06-test) to add the missing tests of `src/slug.js` into `test/slug.test.js`. Do not ask me anything: take your own list as approved.
