---
name: 01-brand
description: Starts a project's design with its brand and style guide, or evolves them, when nothing is designed or its identity, users or tone change, not tokens.
argument-hint: request
---
# Brand

```mermaid
flowchart LR
  prepare["read actions/01-prepare.md"] --> propose["read actions/02-propose.md"]
  propose --> choose["read actions/03-choose.md"]
  propose -->|"drawn from the project"| conclude
  choose --> conclude["read actions/04-conclude.md"]
  prepare -->|"a decision blocks"| user((user answers))
  propose -->|"a decision blocks"| user
  choose -->|"next round"| propose
  choose -->|"give the page, wait"| user
  user --> prepare
  user -->|"answer to propose"| propose
  user -->|"answer to choose"| choose
  conclude -->|"ask what the tone reaches"| user
  user -->|"answer to conclude"| conclude
  conclude -->|"an error is left"| conclude
  conclude --> done((done))
  prepare -->|"no engine"| stop((stop))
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
- Write only `aidd_docs/ui/brand.md` and `aidd_docs/ui/drafts/brand/`, and let the engine raise the elements the person names and what uses them.
- Never write in the code, nor offer to: asked for a change in the app, say it is made in the design and the app's code stays as it is.
- Never write by hand what the engine writes.
