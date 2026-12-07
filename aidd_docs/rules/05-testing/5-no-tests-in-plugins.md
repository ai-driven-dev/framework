---
description: "Tests for anything shipped under plugins/."
paths:
  - "plugins/**"
targets: [claude, codex]
---

# No tests in plugins

- A plugin holds no tests, since it ships into user projects: a bundled script's tests go in `scripts/__tests__/`.
