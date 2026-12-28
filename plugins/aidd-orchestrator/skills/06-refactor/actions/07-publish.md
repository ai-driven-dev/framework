# 07 - Publish

```mermaid
flowchart TD
  entry(["Reports"])
  notes["Note each finding back after its fix, each theoretical limit review kept out and each behavior pin.md flags"]
  commit[["/aidd-vcs:01-commit the task folder"]]
  pr[["/aidd-vcs:02-pull-request opens the draft with the notes and each report by path"]]
  opened(["Draft pull request URL"])
  stopped(["Publish failed"])
  entry --> notes
  notes --> commit
  commit -->|committed| pr
  commit -->|refused| stopped
  pr -->|opened| opened
  pr -->|failed| stopped
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class opened success
  class notes step
  class commit,pr skill
  class stopped stop
```

## Rules

- For the performance axis, note the figures of pin.md and assert.md.
