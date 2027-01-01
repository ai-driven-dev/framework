# 03 - Refine

```mermaid
flowchart TD
  entry(["snapshot.md and proposals.md"])
  pick["Take the items proposals.md keeps for this sprint"]
  product[["reviewer agent runs /aidd-refine:06-three-amigos as product on the kept items"]]
  delivery[["reviewer agent runs /aidd-refine:06-three-amigos as delivery on the kept items"]]
  quality[["reviewer agent runs /aidd-refine:06-three-amigos as quality on the kept items"]]
  reconcile[["/aidd-refine:06-three-amigos with the three reports"]]
  challenge[["reviewer agent runs /aidd-refine:02-challenge on the reconciled findings"]]
  write["Write each kept item's acceptance criteria, estimate, split and any blocking Spike, or none, into refinement.md"]
  refined(["refinement.md ready"])
  stopped(["Refinement unavailable"])
  entry --> pick
  pick --> product & delivery & quality
  pick -->|none| write
  product -->|unavailable| stopped
  delivery -->|unavailable| stopped
  quality -->|unavailable| stopped
  product & delivery & quality --> reconcile
  reconcile --> challenge
  challenge -->|challenged| write
  challenge -->|unavailable| stopped
  write --> refined
  subgraph reviewer-agent ["reviewer agent"]
    product
    delivery
    quality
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
  class product,delivery,quality,challenge agent
  class stopped stop
```

## Rules

- Keep the three agents' disagreements explicit.
- Answer in refinement.md every finding and question the challenge left.
- Split a Story that fails INVEST into sibling Stories under its Epic, and turn an Epic that fits one sprint into a Story.
