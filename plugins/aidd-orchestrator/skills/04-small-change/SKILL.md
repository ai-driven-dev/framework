---
name: 04-small-change
description: Delivers a small, clearly stated change into a draft pull request; for a larger or unclear request use the sdlc flow.
argument-hint: "[--auto] change | ticket"
---

# Deliver a small change

```mermaid
flowchart TD
  entry(["Change request"])
  frame["actions/01-frame.md"]
  deliver["actions/02-deliver.md"]
  assert["actions/03-assert.md"]
  review["actions/04-review.md"]
  repair["actions/05-repair.md"]
  publish["actions/06-publish.md"]
  done([Draft pull request])
  stopped([Run stopped])
  entry --> frame
  frame -->|ready| deliver
  frame -->|stopped| stopped
  deliver -->|delivered| assert
  deliver -->|stopped| stopped
  assert -->|cleared| review
  assert -->|findings| repair
  assert -->|repeated| review
  assert -->|stopped| stopped
  review -->|cleared| publish
  review -->|findings| repair
  review -->|repeated| publish
  review -->|stopped| stopped
  repair -->|assert-repaired| assert
  repair -->|review-repaired| review
  repair -->|stopped| stopped
  publish -->|opened| done
  publish -->|stopped| stopped
```

## Transversal rules

- Run every call a phase draws through the skill or agent it names, each agent briefed with [brief.md](assets/brief.md) filled, its task folder an absolute path.
- Run every agent in the foreground, and never end the turn while one runs.
- Keep the run in one task folder, reused for the same request or created under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/`, recorded with this flow's `scripts/flow-state.cjs <task-folder>`: `start <mode>` once, then `route <outcome>` at each phase end.
- Run interactive, pausing at each wait, unless the request's first word is `--auto`, which takes its auto route.
- Withhold any irreversible or paid action beyond this run's task branch and draft pull request, such as merging or force-pushing, say what was withheld, and end by listing the draft pull request and each report by path.
- Run the project's Agent checks in every executor before it returns.
- Repair each finding once, so a round with any new finding is `findings` and a round whose findings all came back after their repair takes its stage's repeated outcome, noted in the pull request.
