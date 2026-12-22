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
```
