---
name: 04-fix-bug
description: Delivers a verified bug fix in a draft pull request when asked to fix a bug or regression.
---

# Fix a Bug

```mermaid
flowchart TD
  entry(["Bug report or existing issue"])
  diagnose("references/01-diagnose.md")
  repair("references/02-repair.md")
  assert("references/03-assert.md")
  review("references/04-review.md")
  publish("references/05-publish.md")
  done([Draft pull request and evidence])
  blocked([Blocking evidence or prerequisite])
  planning([Correction needs a plan])
  entry --> diagnose
  diagnose -->|cause-confirmed| repair
  diagnose -->|needs-plan| planning
  diagnose -->|blocked| blocked
  repair -->|candidate-ready| assert
  repair -->|diagnosis-invalidated| diagnose
  repair -->|needs-plan| planning
  repair -->|blocked| blocked
  assert -->|passed| review
  assert -->|correction-needed| repair
  assert -->|blocked| blocked
  review -->|approved| publish
  review -->|correction-needed| repair
  review -->|diagnosis-invalidated| diagnose
  review -->|blocked| blocked
  publish -->|published| done
  publish -->|blocked| blocked
```

## Transversal rules

- Run every phase and step in order and invoke each capability it names, Assert and Review included, however small the fix.
- Check that a required capability is available before invoking it.
- Keep ticket state unchanged and change remote Git state only in Publish.
- Return the draft URL, branch, commit and reports available at the terminal outcome.
- Repeat a failed check only after a relevant change or a restored prerequisite.
