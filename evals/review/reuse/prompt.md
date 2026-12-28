---
description: The review of a change that splits a text into words again, while the project already has a words helper, reports the duplicate and points to the helper.
plugins: ["../../../plugins/aidd-orchestrator", "../../../plugins/aidd-dev", "../../../plugins/aidd-vcs", "../../../plugins/aidd-pm", "../../../plugins/aidd-refine", "../../../plugins/aidd-context"]
allowed_tools: [Read, Glob, Grep, Skill, Agent, Bash, Write, Edit]
max_turns: 60
timeout_seconds: 900
---

Use the review skill (aidd-dev:05-review) on the code axis over the last commit, `HEAD~1..HEAD`, and write its report into `aidd_docs/tasks/initials/review.md`.
