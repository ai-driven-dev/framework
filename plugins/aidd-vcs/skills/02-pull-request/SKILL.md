---
name: 02-pull-request
description: Creates a draft pull or merge request from the current branch, or updates an existing one, when the user wants to open or refresh a request.
argument-hint: base | title | auto
---

# Pull Request

```mermaid
flowchart LR
  new([new request]) --> collect["read actions/01-collect.md"]
  existing([existing request]) -->|"change to reflect"| collect
  existing -->|"targeted edit"| update["read actions/04-update.md"]
  collect --> draft["read actions/02-draft.md"]
  draft <-->|"title and body to approve, unless auto"| user((user answers))
  draft -->|"declined"| stopped((stopped))
  draft -->|"new request"| create["read actions/03-create.md"]
  draft -->|"existing request"| update
  create -->|"check fails"| create
  update -->|"check fails"| update
  create --> created((draft request))
  update --> updated((updated request))
```

## Transversal rules

- Never commit, push, or branch here.
