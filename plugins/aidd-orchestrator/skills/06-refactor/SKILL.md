---
name: 06-refactor
description: Refactors code under a pinned behavior into a draft pull request, on one axis; for a feature, a bug or a small change use its own flow.
argument-hint: "[--auto] scope | audit report"
---

# Refactor code end to end

Before any other step, start the run with `scripts/flow-state.cjs <task-folder> start <auto|interactive>` from this skill's own folder, not the project's, then follow what it prints: the task folder is the request's own, reused or created under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/`, and the mode is `auto` only when the request carries `--auto`.

```mermaid
flowchart TD
  entry(["Refactor request"])
  frame["actions/01-frame.md"]
  plan["actions/02-plan.md"]
  pin["actions/03-pin.md"]
  deliver["actions/04-deliver.md"]
  assert["actions/05-assert.md"]
  review["actions/06-review.md"]
  publish["actions/07-publish.md"]
  done(["Draft pull request"])
  stopped(["Run stopped"])
  entry --> frame
  frame -->|ready| plan
  frame -->|stopped| stopped
  plan -->|planned| pin
  plan -->|stopped| stopped
  pin -->|pinned| deliver
  pin -->|stopped| stopped
  deliver -->|delivered| assert
  deliver -->|stopped| stopped
  assert -->|cleared| review
  assert -->|findings| deliver
  assert -->|repeated| review
  assert -->|stopped| stopped
  review -->|cleared| publish
  review -->|findings| deliver
  review -->|repeated| publish
  review -->|stopped| stopped
  publish -->|opened| done
  publish -->|hook| deliver
  publish -->|stopped| stopped
  subgraph frame-stage ["Frame"]
    frame
    plan
  end
  subgraph deliver-stage ["Deliver"]
    pin
    deliver
  end
  subgraph check-stage ["Check"]
    assert
    review
  end
  subgraph publish-stage ["Publish"]
    publish
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef phase fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class frame,plan,pin,deliver,assert,review,publish phase
  class done success
  class stopped stop
```

## Transversal rules

- Withhold any effect no phase draws that reverting cannot undo, such as a merge, a force-push, a deletion, a new charge or the pick of a paid provider or plan, and say what was withheld.
