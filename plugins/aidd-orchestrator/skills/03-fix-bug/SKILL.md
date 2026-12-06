---
name: 03-fix-bug
description: Delivers a bug fix in a draft pull request, isolating its repair, assertion and review, when asked to fix a bug or regression.
---

# Fix a Bug

```mermaid
flowchart TD
  entry(["Bug report or existing issue"])
  diagnose("references/01-diagnose.md")
  plan("references/02-plan.md")
  implement("references/03-implement.md")
  check("references/04-check.md")
  publish("references/05-publish.md")
  done([Draft pull request and evidence])
  blocked([Blocking evidence or prerequisite])
  entry --> diagnose
  diagnose -->|cause-confirmed| implement
  diagnose -->|needs-plan| plan
  diagnose -->|blocked| blocked
  plan -->|planned| implement
  plan -->|blocked| blocked
  implement -->|candidate-ready| check
  implement -->|diagnosis-invalidated| diagnose
  implement -->|needs-plan| plan
  implement -->|blocked| blocked
  check -->|approved| publish
  check -->|correction-needed| implement
  check -->|diagnosis-invalidated| diagnose
  check -->|blocked| blocked
  publish -->|published| done
  publish -->|debug-report-missing| diagnose
  publish -->|assert-report-missing| implement
  publish -->|review-report-missing| check
  publish -->|blocked| blocked
```

## Transversal rules

- Read each phase on the route taken before acting in it, and invoke each capability it names, however small the change.
- Check that a named capability is available before invoking it.
- Delegate an agent call to the installed agent of that role, otherwise give the same brief to the host's default subagent.
- Pass every candidate through Check before Publish, and commit only the task folder after Check approves.
- Keep ticket state unchanged and change remote Git state only in Publish.
- Return the draft URL, branch, commit and reports available at the terminal outcome.
- Repeat a failed check only after a relevant change or a restored prerequisite.
