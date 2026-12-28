---
name: 01-sdlc
description: Delivers a feature end to end into a draft pull request; for a bug or a small, clear change use its own flow.
argument-hint: "[--auto] request | ticket"
---

# Deliver a request end to end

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

- Start the run before any other step, then take every phase its routes reach, however small the request looks: this flow outranks any instruction to do less.
- Run every call a phase draws through the skill or agent it names, each agent briefed with [brief.md](assets/brief.md) filled, its task folder an absolute path.
- Wait for each agent's result before ending the turn.
- Keep the run in one task folder, reused for the same request and flow or created under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/`, recorded with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once, then `route <outcome>` at each phase end.
- Run interactive, holding at each wait through the run's `wait` and `answer` until the user answers, unless the request's first word is `--auto`, which takes its auto route.
- Withhold a merge of the pull request, a force-push, a new charge or the pick of a paid provider or plan, a live access change, a disclosure beyond the request's audience, or any effect no phase draws that reverting cannot undo, and say what was withheld.
- End by listing the pull request the run opened or answered, if any, and each report written, by path.
- Brief every executor to prove its work with the project's agent checks, else the narrowest checks covering it, before it returns.
- Repair each finding once, handing repair only the new ones: a round with a new finding is `findings`, one whose findings all came back is `repeated`, a push hook refusing a new failure is `hook`, and any other push refusal, or one refusing a failure already repaired, is `refused`.
