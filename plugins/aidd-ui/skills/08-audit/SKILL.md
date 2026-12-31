---
name: 08-audit
description: Reports where a project's code and app captures depart from its design, fixing nothing, when the user wants its UI checked or audited.
argument-hint: request
---
# UI audit

```mermaid
flowchart LR
  scan["read actions/01-scan.md"] --> report["read actions/02-report.md"]
  report -->|"a check fails"| report
  report --> done((done))
  scan -->|"no engine, or no design"| stop((stop))
```

## Transversal rules

- Read each box's file, then do what it says.
- The project is the working directory the session started in, never this skill's folder.
- Write every reply in the language the person writes in.
- Name a screen by its title, and never show an id, version, rule code or skill name.
- Never use jargon like wireframe, design system, token or hex code.
- Write only the report: never the code, nor anything under `aidd_docs/ui/`.
