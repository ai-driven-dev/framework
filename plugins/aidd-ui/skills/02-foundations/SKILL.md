---
name: 02-foundations
description: Lays a project's design system and tokens, or carries a token change, when the user wants to set up, extract or change them, not brand or screens.
argument-hint: request
---
# Foundations

```mermaid
flowchart LR
  prepare["read actions/01-prepare.md"] --> write["read actions/02-write.md"]
  write --> conclude["read actions/03-conclude.md"]
  prepare -->|"a decision blocks"| user((user answers))
  write -->|"a decision blocks"| user
  user --> prepare
  user -->|"answer to write"| write
  conclude -->|"an error is left"| conclude
  conclude --> done((done))
  prepare -->|"no engine, no brand, or change refused"| stop((stop))
```

## Transversal rules

- Read each box's file, then do what it says.
- The person decides: where a step asks, your question is the turn's whole result, so end on it and wait.
- Never take a request to do it all or go up to the handoff for their answer, only one that names the change and its value.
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
- Write only `system.md`, `tokens.json`, `themes/`, `platforms/`, `breakpoints/` and `drafts/` under `aidd_docs/ui/`.
- Never write in the code, nor offer to: asked for a change in the app, say it is made in the design and the app's code stays as it is.
- Never write by hand what the engine writes.
- Start every path written in a record at the project root.
