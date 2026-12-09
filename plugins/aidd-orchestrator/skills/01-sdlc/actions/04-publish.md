# 04 - Open the draft pull request

```mermaid
flowchart TD
  entry(["Trusted outcome, its notes, the candidate SHA, the branch and the task folder"])
  artifacts["Check that the task folder holds source.md, spec.md, plan.md, assert.md, review.md and challenge.md for the candidate SHA"]
  commit[["/aidd-vcs:01-commit the task folder and push the branch"]]
  verify["Check that the pushed tip is the candidate SHA plus only task folder commits"]
  pr[["/aidd-vcs:02-pull-request opens the draft with the notes, the assumptions of source.md and the artifact list, approved in advance in auto"]]
  published([Draft pull request URL for the checked candidate])
  candidate-changed([Pushed tip changes code after the candidate SHA])
  frame-report-missing([source.md or spec.md missing])
  deliver-report-missing([plan.md or assert.md missing for the candidate])
  check-report-missing([review.md or challenge.md missing for the candidate])
  stopped([Commit, push or pull request unavailable, with completed effects reported])
  entry --> artifacts
  artifacts -->|complete| commit
  artifacts -->|still-missing| stopped
  artifacts -->|frame-report-missing| frame-report-missing
  artifacts -->|deliver-report-missing| deliver-report-missing
  artifacts -->|check-report-missing| check-report-missing
  commit -->|pushed| verify
  commit -->|failed| stopped
  verify -->|matches| pr
  verify -->|code-changed| candidate-changed
  pr -->|opened| published
  pr -->|failed| stopped
```

## Rules

- Take still-missing when flow.json already records a missing-report route from Publish.
- Once `route published` is accepted, commit and push the task folder, so flow.json records the end it reached.
