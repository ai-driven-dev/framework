# 02 - Clarify

```mermaid
flowchart TD
  entry(["source.md, and any reason to change the need"])
  brainstorm[["/aidd-refine:01-brainstorm on original.md and source.md, and any reason to change, into brainstorm.md"]]
  approve(("Wait for need approval"))
  clear(["brainstorm.md approved"])
  stopped(["No need found"])
  entry --> brainstorm
  brainstorm -->|briefed| approve
  brainstorm -->|no-need| stopped
  approve -->|auto| clear
  approve -->|approved| clear
  approve -->|refused| brainstorm
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class clear success
  class brainstorm skill
  class approve wait
  class stopped stop
```

## Rules

- Show the brief from the first message, each point original.md and source.md leave open carrying the answer you would take, and hold only on a shown brief.
- Take the brief's own approval as this wait, never asked twice.
