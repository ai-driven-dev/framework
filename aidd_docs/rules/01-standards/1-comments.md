---
description: "Comments in source and test code."
paths:
  - "**/*.js"
  - "**/*.cjs"
  - "**/*.mjs"
  - "**/*.jsx"
  - "**/*.ts"
  - "**/*.cts"
  - "**/*.mts"
  - "**/*.tsx"
targets: [claude, codex]
---

# Comments

- A comment says why: a constraint, a trap or a measured fact. Never what the code already says.
- One line by default; more only when the reason does not fit.
- One comment block per declaration, never two stacked.
- Delete a comment that became false; never shorten one until it is.
