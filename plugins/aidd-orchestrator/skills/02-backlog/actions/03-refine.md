# 03 - Refine

```mermaid
flowchart TD
  entry(["snapshot.md and proposals.md"])
  pick["Pick the named item, else at most 5 Epics or Stories nearest the top that are not ready"]
  amigos[["three reviewer agents in parallel, one per role (product, delivery, quality), each run /aidd-pm:08-three-amigos on the picked items with its role"]]
  reconcile[["/aidd-pm:08-three-amigos with the three reports"]]
  challenge[["reviewer agent runs /aidd-refine:02-challenge on the reconciled findings"]]
  write["Write each picked item's acceptance criteria, estimate, split and any blocking Spike, answering every finding and question, or none, into refinement.md"]
  refined(["refinement.md ready"])
  stopped(["Refinement unavailable"])
  entry --> pick
  pick -->|picked| amigos
  pick -->|none| write
  amigos -->|assessed| reconcile
  amigos -->|unavailable| stopped
  reconcile --> challenge
  challenge -->|challenged| write
  challenge -->|unavailable| stopped
  write --> refined
  subgraph reviewer-agent ["reviewer agent"]
    amigos
    challenge
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class refined success
  class pick,write step
  class reconcile skill
  class amigos,challenge agent
  class stopped stop
```

## Rules

- Keep the three agents' disagreements explicit.
- Split a Story that fails INVEST into sibling Stories under its Epic, and turn an Epic that fits one sprint into a Story.
