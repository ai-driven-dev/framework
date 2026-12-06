# Open a draft pull request

```mermaid
flowchart TD
  entry(["Approved commit, fix branch, reports, task folder and any issue reference."])
  artifacts["Check that the task folder holds debug.md, and assert.md and review.md for the approved SHA"]
  reports[["/aidd-vcs:01-commit the task folder"]]
  resolve["Resolve remote refs and check that the tip changes only the task folder after the approved SHA"]
  lookup["Look for an existing request on the remote head"]
  push["Push the tip to the resolved branch"]
  draft[["/aidd-vcs:02-pull-request prepares the draft"]]
  approve(("Wait for draft approval"))
  create["Create after the VCS head and base SHA checks"]
  verify["Verify draft URL and expected remote refs"]
  debug-report-missing([debug.md missing])
  assert-report-missing([assert.md missing for the approved SHA])
  review-report-missing([review.md missing for the approved SHA])
  published([Draft for approved head and base verified])
  blocked([Publication blocked with completed effects reported])
  entry --> artifacts
  artifacts -->|complete| reports
  artifacts -->|debug-report-missing| debug-report-missing
  artifacts -->|assert-report-missing| assert-report-missing
  artifacts -->|review-report-missing| review-report-missing
  reports -->|committed-or-ignored| resolve
  reports -->|cannot-commit| blocked
  resolve -->|review-matches| lookup
  resolve -->|stale-or-unrelated| blocked
  lookup -->|conflict-or-unavailable| blocked
  lookup -->|head-needs-push| push
  lookup -->|existing-draft-matches| verify
  lookup -->|head-ready-no-draft| draft
  push -->|existing-draft| verify
  push -->|no-draft| draft
  push -->|push-failed| blocked
  draft --> approve
  approve -->|approved| create
  approve -->|refused| blocked
  create -->|created| verify
  create -->|uncertain| lookup
  create -->|cannot-create| blocked
  verify -->|matches| published
  verify -->|unconfirmed| blocked
```

## Rules

- Send a missing report back to its phase once, then stop with the reports available.
- Skip the draft approval only when the request explicitly approves draft creation, never for a plain fix request.
- Push with `git push <remote> <sha>:<destination-ref>` and verify the remote SHA.
- Pass the pinned head and base SHAs to the pull request skill.
- Give the draft the issue reference and reproduction, regression and gate evidence.
- Retry creation only after confirming the uncertain attempt created no draft.
