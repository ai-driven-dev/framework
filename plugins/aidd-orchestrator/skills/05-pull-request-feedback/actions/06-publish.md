# 06 - Publish

```mermaid
flowchart TD
  entry(["Reports"])
  push["Push the branch plainly"]
  ci["Read the CI of the pushed commit"]
  notes["Note each finding back after its fix, each theoretical limit or question review kept out and any foreign CI failure"]
  reply[["/aidd-vcs:06-answer-comments on the pull request, each fixed thread citing its commit, resolving none"]]
  request["Request the review again with the notes, proposing one issue per follow-up of triage.md"]
  published(["Pull request answered"])
  hook(["Push hook refused"])
  ci-red(["CI red caused by this pull request"])
  stopped(["Push refused, CI failure back after its fix, or reply or review request impossible"])
  entry --> push
  push -->|pushed| ci
  push -->|hook| hook
  push -->|refused| stopped
  ci -->|green| notes
  ci -->|foreign-failure| notes
  ci -->|caused-failure| ci-red
  ci -->|back-failure| stopped
  notes --> reply
  reply -->|replied| request
  reply -->|failed| stopped
  request -->|requested| published
  request -->|failed| stopped
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class published,hook,ci-red success
  class push,ci,notes,request step
  class reply skill
  class stopped stop
```

## Rules

- Tell a CI failure this pull request causes from one back after its fix and from a foreign one.
