---
name: 08-design-system
description: Designs a need from brand to published screens, the design system alone, or what a project's design lacks; for one element use aidd-ui.
argument-hint: "[--auto] need | design system | nothing"
---

# Design a project's UI

Before any other step, start the run with `scripts/flow-state.cjs <task-folder> start` from this skill's own folder, not the project's, then follow what it prints: the task folder is the request's own, reused or created under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/`, and `--auto` is added only when the request carries it.

```mermaid
flowchart TD
  entry(["Design request"])
  plan["read actions/01-plan.md"]
  design["read actions/02-design.md"]
  review["read actions/03-review.md"]
  done(["Design published"])
  proposed(["Work list proposed"])
  open(["Design published in part"])
  stopped(["Run stopped"])
  entry --> plan
  plan -->|approved| design
  plan -->|auto| proposed
  plan -->|empty| done
  plan -->|stopped| stopped
  design -->|designed| review
  design -->|stopped| stopped
  review -->|published| done
  review -->|left| design
  review -->|open| open
  subgraph plan-stage ["Plan"]
    plan
  end
  subgraph design-stage ["Design"]
    design
  end
  subgraph review-stage ["Review"]
    review
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef phase fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class plan,design,review phase
  class done success
  class proposed,open,stopped stop
```

## Transversal rules

- Withhold any effect no phase draws that reverting cannot undo, such as a merge, a force-push, a deletion, a new charge or the pick of a paid provider or plan, and say what was withheld.
- Start at once when nothing is named: the request is then all the design lacks.
- Speak to the user by what they will see, never by a file, an id, a row or a skill.
- Load each aidd-ui skill in this conversation, never through an agent: it asks the user.
