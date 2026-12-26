# 02 - Triage

```mermaid
flowchart TD
  entry(["snapshot.md"])
  classify["Classify each item added since the last session as an Epic, Story, Task, Spike or Defect, or as the duplicate of an existing item"]
  health["Check the backlog for duplicates, dead items, items with no type or parent, relations to a closed or missing item, and live children under a closed parent"]
  write["Write each proposal with its item, kind, owning aidd-pm skill, before, after and evidence, grouped by kind, into proposals.md"]
  triaged(["proposals.md ready"])
  stopped(["Snapshot unusable"])
  entry --> classify
  classify -->|classified| health
  classify -->|unusable| stopped
  health --> write
  write --> triaged
```

## Rules

- Classify by the observed need: several deliverable slices as an Epic, one deliverable behavior as a Story, delivery work with no user value of its own as a Task, an unknown that blocks an estimate as a Spike, and a behavior that differs from the expected one as a Defect.
- Count an item dead past the age `aidd_docs/memory/backlog.md` sets, else 6 months without activity, and propose to cancel it on that age alone, never to delete it.
- Keep at most 30 proposals, the most certain first, and say how many wait for the next session.
