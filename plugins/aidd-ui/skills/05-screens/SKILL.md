---
name: 05-screens
description: Dresses a project's wireframes as screens, or changes or drops one, when its design system is laid, not to start a design, a brand or a journey.
argument-hint: request
---
# Screens

```mermaid
flowchart LR
  prepare["read actions/01-prepare.md"] --> propose["read actions/02-propose.md"]
  propose --> choose["read actions/03-choose.md"]
  choose -->|"no variant stands out"| propose
  choose -->|"a wireframe is left"| propose
  choose --> conclude["read actions/04-conclude.md"]
  prepare -->|"a screen is sent back, changed or dropped"| conclude
  prepare -->|"a decision blocks"| user((user answers))
  propose -->|"a decision blocks"| user
  choose -->|"give the page, wait"| user
  user --> prepare
  user -->|"answer to propose"| propose
  user -->|"answer to choose"| choose
  conclude -->|"an error is left"| conclude
  conclude --> done((done))
  prepare -->|"no engine, no system, or a component is missing"| stop((stop))
```

## Transversal rules

- Read each box's file, then do what it says.
- The person decides: where a step asks, your question is the turn's whole result, so end on it and wait.
- Never take a request to do it all, apply it or go up to the handoff for their answer.
- The project is the working directory the session started in, never this skill's folder: look for its files and write them there.
- Call tools, speaking only to ask or to give the final reply.
- Write every reply, question, option and label in the language the person writes in, even when the project's own files use another.
- Say what the person will see, by record title and state label.
- Never show or link a path, file name, id, rule code, size, version or unit.
- Never show a skill name, history, changelog or warning count.
- Never use jargon like wireframe, design system, token or hex code.
- Call a wireframe a layout sketch, « maquette » in French, never « plan ».
- Call the showcase « la vitrine » in French, and show a page by pointing to it.
- Say once per conversation: double-click `index.html` in `aidd_docs/ui/showcase/`.
- On a web project, show a width by pointing to the Ordinateur or Téléphone switch.
- Never hand over a capture or a temp file, and leave no temp file in the project.
- End on what was done, or on the one decision the person has to take, never on an offer nor on what to do next.
- Save by writing the design files, and never use git unless asked.
- Write only `screens/` and `drafts/` under `aidd_docs/ui/`.
- Never write in the code, nor offer to: asked for a change in the app, say it is made in the design and the app's code stays as it is.
- Never write by hand what the engine writes.
- Start every path written in a record at the project root.
- Never create a missing component, style or layout sketch: name it and stop.
