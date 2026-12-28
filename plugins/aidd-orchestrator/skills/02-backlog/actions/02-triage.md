# 02 - Triage

```mermaid
flowchart TD
  entry(["snapshot.md"])
  classify["Classify each item added since the last session as an Epic, Story, Task, Spike, Defect or duplicate"]
  health["Check the backlog for duplicates, dead items, items with no type or parent, and broken relations"]
  write["Write each proposal, grouped by kind, and the items kept for this sprint into proposals.md"]
  approve(("Wait for triage approval"))
  triaged(["proposals.md approved"])
  stopped(["Snapshot unusable"])
  entry --> classify
  classify -->|classified| health
  classify -->|unusable| stopped
  health --> write
  write --> approve
  approve -->|auto| triaged
  approve -->|approved| triaged
  approve -->|refused| write
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class triaged success
  class classify,health,write step
  class approve wait
  class stopped stop
```

## Rules

- Classify by the observed need: several deliverable slices as an Epic, one deliverable behavior as a Story, delivery work with no user value of its own as a Task, an unknown that blocks an estimate as a Spike, and a behavior that differs from the expected one as a Defect.
- Count as a broken relation one to a closed or missing item, and a live child under a closed parent.
- Count an item dead past the age `aidd_docs/memory/backlog.md` sets, else 6 months without activity, and propose to cancel it on that age alone, never to delete it.
- Write each proposal with its item, kind, owning aidd-pm skill, before, after and evidence.
- Keep at most 30 proposals, the most certain first, and say how many wait for the next session.
- Keep for this sprint the named item, else at most 5 Epics or Stories nearest the top that are not ready.
