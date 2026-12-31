---
name: 07-handoff
description: Writes the UI a task's code builds from its validated screens, when the user wants to hand screens to the implementation, not design or review them.
argument-hint: request
---
# Handoff

```mermaid
flowchart LR
  prepare["read actions/01-prepare.md"] --> propose["read actions/02-propose.md"]
  propose -->|"request asked to hand over"| conclude
  propose -->|"else screens to agree"| user((user answers))
  user -->|"a change"| propose
  user -->|"agreed"| conclude["read actions/03-conclude.md"]
  conclude --> done((done))
  prepare -->|"no engine, or no screen validated"| stop((stop))
```

## Transversal rules

- Read each box's file, then do what it says.
- The project is the working directory the session started in, never this skill's folder.
- Write every reply and question in the language the person writes in.
- Name a screen by its title, and never show an id, version, rule code or skill name.
- Never use jargon like wireframe, design system, token or hex code.
- Never write in the code, nor `ui.md` by hand.
- Never use git unless asked.
