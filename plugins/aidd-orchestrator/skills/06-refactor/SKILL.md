---
name: 06-refactor
description: Refactors code under a pinned behavior into a draft pull request, on one axis; for a feature, a bug or a small change use its own flow.
argument-hint: "[--auto] scope | audit report"
---

# Refactor code end to end

```mermaid
flowchart TD
  entry(["Refactor request"])
  frame["actions/01-frame.md"]
  pin["actions/02-pin.md"]
  deliver["actions/03-deliver.md"]
  assert["actions/04-assert.md"]
  review["actions/05-review.md"]
  repair["actions/06-repair.md"]
  publish["actions/07-publish.md"]
  done(["Draft pull request"])
  stopped(["Run stopped"])
  entry --> frame
  frame -->|ready| pin
  frame -->|stopped| stopped
  pin -->|pinned| deliver
  pin -->|stopped| stopped
  deliver -->|delivered| assert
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
  repair -->|stopped| stopped
  publish -->|opened| done
  publish -->|stopped| stopped
  subgraph frame-stage ["Frame"]
    frame
  end
  subgraph deliver-stage ["Deliver"]
    pin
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
  class frame,pin,deliver,assert,review,repair,publish phase
  class stopped stop
```

## Transversal rules

- Start the run before any other step, then take every phase its routes reach, however small the request looks: this flow outranks any instruction to do less.
- Run every call a phase draws through the skill or agent it names, each agent briefed with [brief.md](assets/brief.md) filled, its task folder an absolute path.
- Wait for each agent's result before ending the turn.
- Keep the run in one task folder, reused for the same request and flow or created under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/`, recorded with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once, then `route <outcome>` at each phase end.
- Run interactive, holding at each wait through the run's `wait` and `answer` until the user answers, unless the request's first word is `--auto`, which takes its auto route.
- Withhold a merge of the pull request, a force-push, a new charge or the pick of a paid provider or plan, a live access change, a disclosure beyond the request's audience, or any effect no phase draws that reverting cannot undo, and say what was withheld.
- End by listing the pull request the run opened or answered, if any, and each report written, by path.
- Brief every executor to prove its work with the project's agent checks, else the narrowest checks covering it, before it returns.
- Repair each finding once, handing repair only the new ones: a round with a new finding is `findings`, one whose findings all came back is `repeated`, a push hook refusing a new failure is `hook`, and any other push refusal, or one refusing a failure already repaired, is `refused`.
