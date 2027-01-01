# 05 - Write

```mermaid
flowchart TD
  entry(["brainstorm.md, amigos.md, and any finding"])
  size["Tell whether the subject fits one item"]
  split["Split it into an Epic and its Stories"]
  write["Write the result into refined.md"]
  written(["refined.md ready"])
  stopped(["Result impossible to write from the answers"])
  entry --> size
  size -->|fits| write
  size -->|too-big| split
  size -->|undecided| stopped
  split --> write
  write --> written
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class written success
  class size,split,write step
  class stopped stop
```

## Rules

- Keep the form of a source that exists.
- Write an idea in the form of the aidd-pm skill that owns it when it is a product, else as a short brief.
- State, in the sections its form allows, the need, who it is for, what is out, the way chosen, the ways rejected with their reason, and how anyone will know it worked.
- Give each Story its own acceptance criteria, and the Epic it belongs to when one exists.
- List each assumption, and each question deferred or still open.
- Add no detail nobody decided.
- Correct each finding handed back where it sits, and change nothing else.
