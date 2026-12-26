# 01 - Collect

```mermaid
flowchart TD
  entry(["Backlog session request, and any refusal handed back"])
  take["Take the named item, or none, without the mode word"]
  read[["explorer agent reads the backlog the aidd-pm skills write, only the named item and its relations when one is named, into snapshot.md: each item's id, type, state, parent, blockers, last activity and readiness, and the items added since the last session"]]
  collected(["snapshot.md ready"])
  stopped(["Backlog unreadable"])
  entry --> take
  take --> read
  read -->|read| collected
  read -->|unreadable| stopped
```

## Rules

- Judge readiness by the Definition of Ready `aidd_docs/memory/backlog.md` sets, else by INVEST, a value or goal, testable acceptance criteria, an estimate, no open blocker, its Epic attached, and the three amigos passed with no open question.
- Report a support left unread as a partial snapshot, never as an empty backlog.
