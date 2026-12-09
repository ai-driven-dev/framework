# 05 - Open a draft pull request

```mermaid
flowchart TD
  entry(["Approved commit, fix branch, reports, task folder and any issue reference."])
  artifacts["Check that the task folder holds debug.md, and assert.md and review.md for the approved SHA"]
  reports[["/aidd-vcs:01-commit the task folder and push the branch"]]
  verify["Check that the pushed tip is the approved SHA plus only task folder commits"]
  lookup["Look for an existing draft on the pushed branch"]
  pr[["/aidd-vcs:02-pull-request opens the draft with the head and base SHAs pinned, approved in advance in auto"]]
  debug-report-missing([debug.md missing])
  assert-report-missing([assert.md missing for the approved SHA])
  review-report-missing([review.md missing for the approved SHA])
  published([Draft for the approved SHA])
  blocked([Publication blocked with completed effects reported])
  entry --> artifacts
  artifacts -->|complete| reports
  artifacts -->|still-missing| blocked
  artifacts -->|debug-report-missing| debug-report-missing
  artifacts -->|assert-report-missing| assert-report-missing
  artifacts -->|review-report-missing| review-report-missing
  reports -->|pushed| verify
  reports -->|failed| blocked
  verify -->|matches| lookup
  verify -->|code-changed| blocked
  lookup -->|draft-exists| published
  lookup -->|no-draft| pr
  pr -->|opened| published
  pr -->|refused-or-failed| blocked
```

## Rules

- Take still-missing when flow.json already records a missing-report route from Publish.
- Once `route published` is accepted, commit and push the task folder, so flow.json records the end it reached.
- Give the draft the issue reference and reproduction, regression and gate evidence.
