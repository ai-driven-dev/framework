# Review the candidate independently

```mermaid
flowchart TD
  entry(["Brief, task folder, original base, candidate, regression proof and passing Assert round."])
  match["Match the latest Assert round to the candidate"]
  review[["reviewer agent runs /aidd-dev:05-review"]]
  validate[["validator agent verifies the remaining criterion"]]
  match-review["Match the approval in review.md to the current Assert-passing SHA"]
  approved([Review approves the Assert-passing SHA])
  correction-needed([Review finds a defect or the SHA changed])
  diagnosis-invalidated([Independent evidence contradicts the cause])
  blocked([Reviewer or required evidence unavailable])
  entry --> match
  match -->|current-pass| review
  match -->|candidate-changed| correction-needed
  match -->|unverifiable| blocked
  review -->|review-approves| match-review
  review -->|validation-required| validate
  review -->|fix-needed| correction-needed
  review -->|cause-refuted| diagnosis-invalidated
  review -->|cannot-review| blocked
  validate -->|pass| match-review
  validate -->|fix-needed| correction-needed
  validate -->|cause-refuted| diagnosis-invalidated
  validate -->|unverified| blocked
  match-review -->|current-approval| approved
  match-review -->|candidate-changed| correction-needed
  match-review -->|no-matching-report| blocked
```

## Rules

- Start a fresh reviewer for each review round.
- Review from the original base to the candidate SHA.
- Pass debug.md and assert.md with the brief.
- Pass the shared task folder to the reviewer.
- Record red and green regression evidence in review.md.
