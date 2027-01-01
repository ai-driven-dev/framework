# 07 - Save

```mermaid
flowchart TD
  entry(["refined.md approved"])
  save[["executor agent writes refined.md over the source, or where the user chose for an idea told in words, into saved.md"]]
  saved(["Source updated or item created"])
  refused(["Write refused, with its reason"])
  stopped(["Destination unwritable"])
  entry --> save
  save -->|saved| saved
  save -->|refused| refused
  save -->|unwritable| stopped
  subgraph executor-agent ["executor agent"]
    save
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class saved,refused success
  class save agent
  class stopped stop
```

## Rules

- Write a ticket through the aidd-pm skill that owns its type, and a file in place.
- Create an Epic before its Stories, and link each Story to it.
- Write into saved.md each item written outside the task folder, with its path or link.
