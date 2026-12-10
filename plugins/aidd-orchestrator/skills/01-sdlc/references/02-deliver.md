# 02 - Deliver

## Behavior

Turn the contract into a plan, then give each phase, in order, to a fresh `executor` agent with the plan and the earlier phases' results. It implements its phase through `/aidd-dev:02-implement` and never calls `/aidd-dev:03-assert`. After the last phase, run `/aidd-dev:03-assert` once in a fresh subagent that did not write the code: it runs the project's agent checks and reports without fixing. A failing report goes to a fresh executor with that report, then assert runs again. Include architecture conformance whenever the project documents architecture. The executor proves a journey criterion with the project's targeted journey command from memory; `/aidd-dev:06-test` only writes a missing journey.

Commit and push the validated work through the commit skill. Send only the clean committed candidate to Check.

```mermaid
---
title: Deliver the candidate
---
flowchart TD
  subgraph PlanStage["Plan the delivery"]
    direction TB
    Contract["$contract"]
    Plan["/aidd-dev:01-plan"]
    PlanArtifact["$plan"]
  end

  subgraph ExecuteStage["Execute each phase, then assert apart"]
    direction TB
    Executor(["fresh executor agent, one per phase"])
    Implement["/aidd-dev:02-implement"]
    Asserter(["fresh assert subagent"])
    Assert["/aidd-dev:03-assert"]
    Test["/aidd-dev:06-test"]
    Commit["/aidd-vcs:01-commit"]
  end

  subgraph HandoffStage["Hand off the candidate"]
    direction TB
    CommittedCandidate["$committed_candidate"]
    Check["03 Check"]
  end

  Contract --> Plan
  Plan --> PlanArtifact
  PlanArtifact -- "Give the next phase." --> Executor
  Executor --> Implement
  Implement -- "A phase remains." --> Executor
  Implement -- "After the last phase." --> Asserter
  Asserter --> Assert
  Assert -- "Return a failing report to a fresh executor." --> Executor
  Assert -- "When no journey is missing, commit the result." --> Commit
  Assert -- "When a journey the plan needs is missing, write it." --> Test
  Test -- "Once the new journey passes, commit the result." --> Commit
  Test -- "Return a failed journey to a fresh executor." --> Executor
  Commit --> CommittedCandidate
  CommittedCandidate --> Check

  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#F3E8FF,stroke:#9333EA,color:#581C87,stroke-width:2px
  classDef artifact fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef zone fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px

  class Plan,Implement,Assert,Test,Commit skill
  class Executor,Asserter agent
  class Contract,PlanArtifact,CommittedCandidate artifact
  class Check zone
```
