---
name: 03-assert
description: Checks work against the project's coding assertions into a pass or fail report, when the user wants an implementation verified.
argument-hint: work | task folder
---

# Assert

```mermaid
flowchart LR
  entry([work or task folder]) --> assert["read actions/01-assert.md"]
  assert <-->|"no task folder: keep the report in a file?"| user((user answers))
  assert -->|"report written or shown"| done((done))
  assert -->|"no check found"| stop((stop))
```

## Transversal rules

- Speak only to ask or to give the final reply, and call tools otherwise.
- Verdict from exit codes only: one non-zero exit, or one check not run, is a FAIL.
- Change nothing but the report and what a check rewrites itself: no code, no test, no config.
- Do not commit or push.
