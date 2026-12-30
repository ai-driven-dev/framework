---
name: 13-access-check
description: Checks read-only each link of the project's ecosystem against this machine's access, when the user wants to verify or diagnose service access.
argument-hint: tool
---

# Access Check

```mermaid
flowchart LR
  entry([no argument, or a tool]) --> check["read actions/01-check.md"]
  check --> reported((access report))
  check -->|"no memory, no ecosystem.md, or unknown tool"| stopped((stopped))
```
