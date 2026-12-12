---
name: 14-flow-generate
description: Creates or revises flows when the user wants to orchestrate skills or agents.
---

# Flow Generate

```mermaid
flowchart TD
  entry([request]) --> define["actions/01-define.md"]
  define <-->|"contract to confirm"| user((user decision))
  define -->|"contract confirmed"| write["actions/02-write.md"]
  define -->|"no orchestration needed"| stopped([stopped])
  write -->|"files written"| verify["actions/03-verify.md"]
  write -->|"target unavailable"| stopped
  verify -->|"structural finding"| write
  verify -->|"validation passes"| ready([ready for trial])
  verify -->|"scope decision"| define
  verify -->|"cannot repair"| stopped
```

## Transversal rules

- Keep execution rules with the capability that owns them.
- Preserve existing flow behavior unless the request changes it.
