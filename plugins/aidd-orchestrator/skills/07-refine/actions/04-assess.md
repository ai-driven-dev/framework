# 04 - Assess

```mermaid
flowchart TD
  entry(["brainstorm.md, challenge.md"])
  product[["reviewer agent runs /aidd-refine:06-three-amigos as product on brainstorm.md"]]
  delivery[["reviewer agent runs /aidd-refine:06-three-amigos as delivery on brainstorm.md"]]
  quality[["reviewer agent runs /aidd-refine:06-three-amigos as quality on brainstorm.md"]]
  reconcile[["/aidd-refine:06-three-amigos with the three reports"]]
  keep["Write its result into amigos.md"]
  answer(("Wait for the answers"))
  assume["Answer each blocking question on its line of brainstorm.md: `Assumed: <answer>`"]
  record["Add each answer, or its deferral, to brainstorm.md"]
  settled(["Every question answered or deferred"])
  stopped(["A view unavailable, or the need undecided in auto"])
  entry --> product & delivery & quality
  product -->|unavailable| stopped
  delivery -->|unavailable| stopped
  quality -->|unavailable| stopped
  product & delivery & quality --> reconcile
  reconcile --> keep
  keep -->|none| settled
  keep -->|questions| answer
  answer -->|auto| assume
  answer -->|approved| record
  answer -->|refused| keep
  assume -->|assumed| settled
  assume -->|undecided| stopped
  record --> settled
  subgraph reviewer-agent ["reviewer agent"]
    product
    delivery
    quality
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class settled success
  class product,delivery,quality agent
  class reconcile skill
  class answer wait
  class keep,assume,record step
  class stopped stop
```

## Rules

- Ask every blocking and material question at the wait, each with the answer you would give, or who should settle it and when for a fact only the user holds, and ask again any the user left out.
- Take an answer the user changes as approved, and as refused only an answer that reopens a question.
- Defer a question only when the user says so or takes the deferral you offered, and write who settles it and when.
- Assume the least that lets the subject go on, and leave every other question open in brainstorm.md.
- Call a question `undecided` only when no assumption leaves the need standing.
