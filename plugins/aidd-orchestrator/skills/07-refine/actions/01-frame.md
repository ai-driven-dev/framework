# 01 - Frame

```mermaid
flowchart TD
  entry(["Idea, ticket or file"])
  tell["Tell an idea, a ticket reference or a file"]
  ticket[["/aidd-pm:01-ticket-info on the referenced ticket"]]
  original["Write the idea, ticket or file verbatim into original.md"]
  explore[["explorer agent reads what the project already holds on the subject into source.md"]]
  framed(["source.md ready"])
  stopped(["Subject empty or unreadable"])
  entry --> tell
  tell -->|ticket| ticket
  tell -->|content| original
  tell -->|empty| stopped
  ticket -->|found| original
  ticket -->|unavailable| stopped
  original --> explore
  explore -->|read| framed
  explore -->|unreadable| stopped
  subgraph explorer-agent ["explorer agent"]
    explore
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class framed success
  class tell,original step
  class ticket skill
  class explore agent
  class stopped stop
```

## Rules

- Record in source.md the kind of source and its path or ticket, its facts, and the related decisions, tickets and documents, each with its pointer.
- Read the code only when the subject is software.
