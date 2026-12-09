# 04 - Check the candidate independently

```mermaid
flowchart TD
  entry(["Task folder, review base, candidate SHA, regression proof and assert.md."])
  validate[["validator agent confirms assert.md holds a /aidd-dev:03-assert round for the candidate SHA, reruns the mandatory checks and the regression"]]
  review[["reviewer agent runs /aidd-dev:05-review from the review base to the candidate SHA, into review.md"]]
  match["Match the approval in review.md to the validated SHA"]
  approve(("Wait for outcome approval"))
  approved([Review approves the validated SHA])
  correction-needed([A check finds a defect or the SHA changed])
  diagnosis-invalidated([Independent evidence contradicts the cause])
  blocked([Agent or required evidence unavailable])
  entry --> validate
  validate -->|validated| review
  validate -->|fix-needed| correction-needed
  validate -->|cause-refuted| diagnosis-invalidated
  validate -->|unverified| blocked
  review -->|review-approves| match
  review -->|fix-needed| correction-needed
  review -->|cause-refuted| diagnosis-invalidated
  review -->|cannot-review| blocked
  match -->|current-approval-auto| approved
  match -->|current-approval-interactive| approve
  approve -->|approved| approved
  approve -->|refused| correction-needed
  match -->|candidate-changed| correction-needed
  match -->|no-matching-report| blocked
```

## Rules

- Start a fresh agent for each call of each round.
- Pass debug.md, assert.md and the task folder to each agent.
- Have the reviewer record red and green regression evidence in review.md.
