---
name: 02-backlog
description: Runs one backlog refinement session that triages, cleans, refines and orders the backlog, then writes it once approved; for one item use aidd-pm.
argument-hint: "[--auto] item | nothing"
---

# Refine the backlog in one session

```mermaid
flowchart TD
  entry(["Backlog session request"])
  collect["actions/01-collect.md"]
  triage["actions/02-triage.md"]
  refine["actions/03-refine.md"]
  decide["actions/04-decide.md"]
  apply["actions/05-apply.md"]
  verify["actions/06-verify.md"]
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
  class done success
  class collect,triage,refine,decide,apply,verify phase
  class proposed,open,stopped stop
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
