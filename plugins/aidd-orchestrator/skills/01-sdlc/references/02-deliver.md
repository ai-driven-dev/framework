# 02 - Deliver

## Behavior

Turn the contract into a plan. Give each phase, in order, to a fresh `executor` with the plan and earlier results; it runs `/aidd-dev:02-implement`, never `/aidd-dev:03-assert`. After the last phase, a fresh subagent that wrote no code runs `/aidd-dev:03-assert` once. Include architecture conformance whenever the project documents architecture. A journey criterion is proved by the project's targeted journey command; `/aidd-dev:06-test` only writes a missing one.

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

  subgraph ExecuteStage["Execute phases, assert apart"]
    direction TB
    Executor(["fresh executor per phase"])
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
  PlanArtifact -- "Next phase." --> Executor
  Executor --> Implement
  Implement -- "A phase remains." --> Executor
  Implement -- "After the last phase." --> Asserter
  Asserter --> Assert
  Assert -- "Failing report." --> Executor
  Assert -- "No journey missing." --> Commit
  Assert -- "A needed journey is missing." --> Test
  Test -- "Journey passes." --> Commit
  Test -- "Journey fails." --> Executor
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
