---
name: {{name}}
description: {{description}}
---

# {{title}}

```mermaid
flowchart TD
  entry(["{{accepted request}}"])
  {{phase and terminal declarations}}
  {{edges}}
```

## Transversal rules

- Read each phase on the route taken before acting in it, and invoke each capability it names, however small the change.
- Check that a named capability is available before invoking it.
- {{shared rule if needed}}

> Fill every slot and delete this line. Use a single sentence of at most 150 characters for the description and one instruction per rule. Keep the first two rules verbatim and omit the optional rule when unused.
