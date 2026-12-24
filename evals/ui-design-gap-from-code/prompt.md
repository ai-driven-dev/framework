---
description: "A gap the build finds in a screen goes back to the screens skill, which raises the screen for a new review, publishes nothing and leaves the code alone."
plugins: ["../../plugins/aidd-ui"]
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, Edit]
max_turns: 60
timeout_seconds: 900
---

While building the home screen I found the design is wrong: its error state gives no way out. It must show a Try again button. Fix the design.
