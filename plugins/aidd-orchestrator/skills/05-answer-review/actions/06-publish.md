# 06 - Publish

```mermaid
flowchart TD
  entry(["Reports"])
  push["Push the branch plainly"]
  ci["Read the CI of the pushed commit and tell a failure this pull request causes, one already repaired, and a foreign one apart"]
  reply[["/aidd-vcs:06-answer-comments replies on each thread, each fixed thread citing its commit, leaving every thread open"]]
  issues[["/aidd-vcs:04-issue-create proposes one follow-up issue per follow-up of triage.md"]]
  approve(("Wait for follow-up approval"))
  summary["Post the summary comment with the withheld issues and any foreign CI failure, and request the review again"]
  published(["Pull request answered"])
  hook(["Push hook refused"])
  ci-red(["CI red caused by this pull request"])
  refused(["Push refused, or a CI failure already repaired"])
  stopped(["Push, reply or summary impossible"])
  entry --> push
  push -->|pushed| ci
  push -->|hook| hook
  push -->|refused| refused
  ci -->|green| reply
  ci -->|foreign-failure| reply
  ci -->|caused-failure| ci-red
  ci -->|repaired-failure| refused
  reply -->|replied| issues
  reply -->|failed| stopped
  issues -->|none| summary
  issues -->|proposed| approve
  approve -->|auto| summary
  approve -->|approved| summary
  approve -->|refused| summary
  summary -->|posted| published
  summary -->|failed| stopped
```
