---
name: 02-backlog
description: Runs one backlog refinement session that triages, cleans, refines and orders the backlog, then writes it once approved; for one item use aidd-pm.
argument-hint: "[--auto] item | nothing"
---

# Refine the backlog in one session

Before any other step, start the run with `scripts/flow-state.cjs <task-folder> start` from this skill's own folder, not the project's, then follow what it prints: the task folder is the request's own, reused or created under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/`, and `--auto` is added only when the request carries it.

```mermaid
flowchart TD
  entry(["Backlog session request"])
  collect["read actions/01-collect.md"]
  triage["read actions/02-triage.md"]
  refine["read actions/03-refine.md"]
  decide["read actions/04-decide.md"]
  apply["read actions/05-apply.md"]
  verify["read actions/06-verify.md"]
  done(["Backlog updated"])
  proposed(["Changes proposed"])
  open(["Backlog updated, findings open"])
  stopped(["Run stopped"])
  entry --> collect
  collect -->|collected| triage
  collect -->|stopped| stopped
  triage -->|triaged| refine
  triage -->|stopped| stopped
  refine -->|refined| decide
  refine -->|stopped| stopped
  decide -->|approved| apply
  decide -->|auto| proposed
  decide -->|empty| done
  decide -->|stopped| stopped
  apply -->|applied| verify
  apply -->|refused| decide
  apply -->|stopped| stopped
  verify -->|verified| done
  verify -->|findings| apply
  verify -->|repeated| open
  verify -->|stopped| stopped
  subgraph survey-stage ["Survey"]
    collect
    triage
  end
  subgraph refine-stage ["Refine"]
    refine
  end
  subgraph decide-stage ["Decide"]
    decide
  end
  subgraph apply-stage ["Apply"]
    apply
    verify
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef phase fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class collect,triage,refine,decide,apply,verify phase
  class done success
  class proposed,open,stopped stop
```

## Transversal rules

- Withhold any effect no phase draws that reverting cannot undo, such as a merge, a force-push, a deletion, a new charge or the pick of a paid provider or plan, and say what was withheld.
