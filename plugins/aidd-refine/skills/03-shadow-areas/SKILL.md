---
name: 03-shadow-areas
description: Finds what a written idea, story, PRD or spec leaves unsaid as questions, then writes the user's answers into it, before building on it.
argument-hint: file
---

# Shadow Areas

```mermaid
flowchart LR
  source([file]) --> scan["read actions/01-scan.md"]
  scan -->|"no file, outside the workspace, empty, or a shadow report"| rejected((rejected))
  scan --> report["read actions/02-report.md"]
  report -->|"validator fails"| report
  report --> done([report next to the source])
  done -->|"user answers"| answer["read actions/03-answer.md"]
  answer -->|"diff approved"| scan
  answer -->|"declined"| done
```

## Transversal rules

- Change the source only through answer, with the user's answers and their approval of the diff.
- Close a gap only when the source answers it, never from an answer given in the conversation.
