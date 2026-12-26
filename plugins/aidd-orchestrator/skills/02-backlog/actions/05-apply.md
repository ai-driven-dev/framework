# 05 - Apply

```mermaid
flowchart TD
  entry(["changes.md, and any findings of verify.md"])
  apply[["executor agent runs each change of changes.md not yet applied, or each finding, through its owning aidd-pm skill, its approval already given, into applied.md with one receipt per change"]]
  applied(["applied.md ready"])
  refused(["A change refused, with its reason"])
  stopped(["Backlog unwritable"])
  entry --> apply
  apply -->|applied| applied
  apply -->|refused| refused
  apply -->|unwritable| stopped
```

