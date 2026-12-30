---
name: 15-flow-generate
description: Creates or revises a flow, a skill chaining skills and agents through phases and user pauses, its runtime refusing a skipped step; not for one skill.
argument-hint: outcome | flow
---

# Flow Generate

```mermaid
flowchart TD
  entry([request]) --> define["read actions/01-define.md"]
  define <-->|"contract to confirm"| user((user decision))
  define -->|"contract confirmed"| write["read actions/02-write.md"]
  define -->|"no orchestration needed"| stopped([stopped])
  write -->|"files written"| verify["read actions/03-verify.md"]
  write -->|"target unavailable"| stopped
  verify -->|"structural finding"| write
  verify -->|"validation passes"| ready([ready for trial])
  verify -->|"scope decision"| define
  verify -->|"cannot repair"| stopped
```

## Transversal rules

- Keep execution rules with the capability that owns them.
- Preserve existing flow behavior unless the request changes it.
