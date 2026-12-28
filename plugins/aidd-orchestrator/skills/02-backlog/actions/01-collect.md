# 01 - Collect

```mermaid
flowchart TD
  entry(["Backlog session request, and any refusal handed back"])
  read[["explorer agent reads the backlog the aidd-pm skills write, or only the named item and its relations, into snapshot.md"]]
  collected(["snapshot.md ready"])
  stopped(["Backlog unreadable"])
  entry --> read
  read -->|read| collected
  read -->|unreadable| stopped
  subgraph explorer-agent ["explorer agent"]
    read
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class collected success
  class read agent
  class stopped stop
```

## Rules

- Record in snapshot.md each item's id, type, state, parent, blockers, last activity and readiness, and the items added since the last session.
- Judge readiness by the Definition of Ready `aidd_docs/memory/backlog.md` sets, else by INVEST, a value or goal, testable acceptance criteria, an estimate, no open blocker, its Epic attached, and the three amigos passed with no open question.
- Report a support left unread as a partial snapshot, never as an empty backlog.
