---
name: 01-sdlc
description: Delivers a feature end to end into a draft pull request; for a bug or a small, clear change use its own flow.
argument-hint: "[--auto] request | ticket"
---

# Deliver a request end to end

Before any other step, start the run with this flow's `scripts/flow-state.cjs <task-folder> start <auto|interactive>`, then follow what it prints: the task folder is the request's own, reused or created under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/`, and the mode is `auto` only when the request opens with `--auto`.

```mermaid
flowchart TD
  entry(["Request"])
  frame["actions/01-frame.md"]
  deliver["actions/02-deliver.md"]
  assert["actions/03-assert.md"]
  review["actions/04-review.md"]
  challenge["actions/05-challenge.md"]
  repair["actions/06-repair.md"]
  publish["actions/07-publish.md"]
  done(["Draft pull request"])
  stopped(["Run stopped"])
  entry --> frame
  frame -->|ready| deliver
  frame -->|stopped| stopped
  deliver -->|delivered| assert
  deliver -->|stopped| stopped
  assert -->|cleared| review
  assert -->|findings| repair
  assert -->|repeated| review
  assert -->|stopped| stopped
  review -->|cleared| challenge
  review -->|findings| repair
  review -->|repeated| challenge
  review -->|stopped| stopped
  challenge -->|cleared| publish
  challenge -->|findings| repair
  challenge -->|repeated| publish
  challenge -->|stopped| stopped
  repair -->|assert-repaired| assert
  repair -->|review-repaired| review
  repair -->|challenge-repaired| challenge
  repair -->|stopped| stopped
  publish -->|opened| done
  publish -->|stopped| stopped
  subgraph frame-stage ["Frame"]
    frame
  end
  subgraph deliver-stage ["Deliver"]
    deliver
  end
  subgraph check-stage ["Check"]
    assert
    review
    challenge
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
  class frame,deliver,assert,review,challenge,repair,publish phase
  class stopped stop
```

## Transversal rules

- Withhold any effect no phase draws that reverting cannot undo, such as a merge, a force-push, a deletion, a new charge or the pick of a paid provider or plan, and say what was withheld.
