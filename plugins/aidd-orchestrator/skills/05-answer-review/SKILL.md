---
name: 05-answer-review
description: Answers a pull request's review, fixing what is wrong and replying on each thread; for a new change use the sdlc flow.
argument-hint: "[--auto] pull request URL | number"
---

# Answer a review

Before any other step, start the run with this flow's `scripts/flow-state.cjs <task-folder> start <auto|interactive>`, then follow what it prints: the task folder is the request's own, reused or created under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/`, and the mode is `auto` only when the request opens with `--auto`.

```mermaid
flowchart TD
  entry(["Pull request with review feedback"])
  collect["actions/01-collect.md"]
  deliver["actions/02-deliver.md"]
  assert["actions/03-assert.md"]
  review["actions/04-review.md"]
  repair["actions/05-repair.md"]
  publish["actions/06-publish.md"]
  done(["Every thread answered"])
  stopped(["Run stopped"])
  entry --> collect
  collect -->|triaged| deliver
  collect -->|empty| done
  collect -->|stopped| stopped
  deliver -->|delivered| assert
  deliver -->|unchanged| publish
  deliver -->|stopped| stopped
  assert -->|cleared| review
  assert -->|findings| repair
  assert -->|repeated| review
  assert -->|stopped| stopped
  review -->|cleared| publish
  review -->|findings| repair
  review -->|repeated| publish
  review -->|stopped| stopped
  repair -->|assert-repaired| assert
  repair -->|review-repaired| review
  repair -->|publish-repaired| review
  repair -->|stopped| stopped
  publish -->|published| done
  publish -->|hook| repair
  publish -->|ci-red| repair
  publish -->|stopped| stopped
  subgraph collect-stage ["Collect"]
    collect
  end
  subgraph deliver-stage ["Deliver"]
    deliver
  end
  subgraph check-stage ["Check"]
    assert
    review
    repair
  end
  subgraph publish-stage ["Publish"]
    publish
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef phase fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class done success
  class collect,deliver,assert,review,repair,publish phase
  class stopped stop
```

## Transversal rules

- Withhold any effect no phase draws that reverting cannot undo, such as a merge, a force-push, a deletion, a new charge or the pick of a paid provider or plan, and say what was withheld.
