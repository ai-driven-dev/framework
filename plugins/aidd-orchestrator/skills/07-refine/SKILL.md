---
name: 07-refine
description: Takes one idea, need, ticket or file from vague to ready, settling every question with the user, or drops it with its reason; not for a whole backlog.
argument-hint: "[--auto] idea | ticket | file"
---

# Refine one subject until it is ready

Before any other step, start the run with `scripts/flow-state.cjs <task-folder> start` from this skill's own folder, not the project's, then follow what it prints: the task folder is the request's own, reused or created under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/`, and `--auto` is added only when the request carries it.

```mermaid
flowchart TD
  entry(["Idea, ticket or file"])
  frame["read actions/01-frame.md"]
  clarify["read actions/02-clarify.md"]
  decide["read actions/03-decide.md"]
  assess["read actions/04-assess.md"]
  write["read actions/05-write.md"]
  check["read actions/06-check.md"]
  save["read actions/07-save.md"]
  done(["Subject refined"])
  proposed(["Refinement proposed"])
  dropped(["Subject dropped, with its reason"])
  stopped(["Run stopped"])
  entry --> frame
  frame -->|framed| clarify
  frame -->|stopped| stopped
  clarify -->|clear| decide
  clarify -->|stopped| stopped
  decide -->|kept| assess
  decide -->|changed| clarify
  decide -->|dropped| dropped
  decide -->|stopped| stopped
  assess -->|settled| write
  assess -->|stopped| stopped
  write -->|written| check
  write -->|stopped| stopped
  check -->|approved| save
  check -->|findings| write
  check -->|questions| assess
  check -->|changed| clarify
  check -->|proposed| proposed
  check -->|stopped| stopped
  save -->|saved| done
  save -->|refused| check
  save -->|stopped| stopped
  subgraph frame-stage ["Frame"]
    frame
  end
  subgraph clarify-stage ["Clarify"]
    clarify
  end
  subgraph decide-stage ["Decide"]
    decide
  end
  subgraph assess-stage ["Assess"]
    assess
  end
  subgraph write-stage ["Write"]
    write
  end
  subgraph check-stage ["Check"]
    check
  end
  subgraph save-stage ["Save"]
    save
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef phase fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class frame,clarify,decide,assess,write,check,save phase
  class done success
  class proposed,dropped,stopped stop
```

## Transversal rules

- Withhold any effect no phase draws that reverting cannot undo, such as a merge, a force-push, a deletion, a new charge or the pick of a paid provider or plan, and say what was withheld.
