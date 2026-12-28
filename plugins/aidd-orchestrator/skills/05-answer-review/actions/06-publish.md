# 06 - Publish

```mermaid
flowchart TD
  entry(["Reports"])
  push["Push the branch plainly"]
  ci["Read the CI of the pushed commit and tell a failure this pull request causes, one already repaired, and a foreign one apart"]
  reply[["/aidd-vcs:06-answer-comments on the pull request, each fixed thread citing its commit, resolving none"]]
  request["Request the review again, proposing one issue per follow-up of triage.md and noting any foreign CI failure"]
  published(["Pull request answered"])
  hook(["Push hook refused"])
  ci-red(["CI red caused by this pull request"])
  stopped(["Push refused, CI failure already repaired, or reply or review request impossible"])
  entry --> push
  push -->|pushed| ci
  push -->|hook| hook
  push -->|refused| stopped
  ci -->|green| reply
  ci -->|foreign-failure| reply
  ci -->|caused-failure| ci-red
  ci -->|repaired-failure| stopped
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
  class push,ci,request step
  class reply skill
  class stopped stop
```
