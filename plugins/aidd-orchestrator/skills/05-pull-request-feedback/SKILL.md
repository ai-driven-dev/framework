---
name: 05-pull-request-feedback
description: Handles the feedback received on a pull request, fixing the code and answering each comment; to review someone's code use aidd-dev.
argument-hint: "[--auto] pull request URL | number"
---

# Handle pull request feedback

Before any other step, start the run with `scripts/flow-state.cjs <task-folder> start` from this skill's own folder, not the project's, then follow what it prints: the task folder is the request's own, reused or created under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/`, and `--auto` is added only when the request carries it.

```mermaid
flowchart TD
  entry(["Pull request with review feedback"])
  collect["read actions/01-collect.md"]
  plan["read actions/02-plan.md"]
  deliver["read actions/03-deliver.md"]
  assert["read actions/04-assert.md"]
  review["read actions/05-review.md"]
  publish["read actions/06-publish.md"]
  done(["Every thread answered"])
  stopped(["Run stopped"])
  entry --> collect
  collect -->|triaged| plan
  collect -->|small| deliver
  collect -->|answers-only| publish
  collect -->|empty| done
  collect -->|stopped| stopped
  plan -->|planned| deliver
  plan -->|stopped| stopped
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
  publish -->|published| done
  publish -->|hook| deliver
  publish -->|ci-red| deliver
  publish -->|stopped| stopped
  subgraph frame-stage ["Frame"]
    collect
    plan
  end
  subgraph deliver-stage ["Deliver"]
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
  class collect,plan,deliver,assert,review,publish phase
  class done success
  class stopped stop
```

## Transversal rules

- Withhold any effect no phase draws that reverting cannot undo, such as a merge, a force-push, a deletion, a new charge or the pick of a paid provider or plan, and say what was withheld.
