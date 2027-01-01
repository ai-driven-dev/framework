# 03 - Decide

```mermaid
flowchart TD
  entry(["brainstorm.md"])
  challenge[["reviewer agent runs /aidd-refine:02-challenge on the idea of brainstorm.md, its options weighed, into challenge.md"]]
  choose(("Wait for the decision to keep, change or drop"))
  judge["Tell whether a deal breaker of challenge.md defeats the need itself"]
  reason["Add the reason to drop to brainstorm.md"]
  kept(["Subject kept"])
  changed(["Need or option to change"])
  dropped(["Subject dropped"])
  stopped(["Challenge unavailable, or the need defeated in auto"])
  entry --> challenge
  challenge -->|challenged| choose
  challenge -->|unavailable| stopped
  choose -->|auto| judge
  choose -->|approved| kept
  choose -->|refused| changed
  choose -->|dropped| reason
  judge -->|stands| kept
  judge -->|defeated| stopped
  reason --> dropped
  subgraph reviewer-agent ["reviewer agent"]
    challenge
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class kept,changed success
  class challenge agent
  class choose wait
  class judge,reason step
  class dropped,stopped stop
```

## Rules

- Show the deal breakers and every option with what it costs and gives, doing nothing included, then say which one you would take and why.
- Take any option shown as approved, and as refused only a change to the need itself or an option nobody weighed.
- Record in brainstorm.md the option taken, under Clear when the user chose it and under Assumed on an `auto` route, and each option rejected with its reason.
