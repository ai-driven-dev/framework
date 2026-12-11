# 04 - Check the candidate independently

```mermaid
flowchart TD
  entry(["Task folder, review base,<br/>candidate SHA, regression proof<br/>and assert.md."])
  subgraph review-stage["Review independently"]
    direction TB
    validate[["validator agent confirms<br/>assert.md holds a<br/>/aidd-dev:03-assert round for<br/>the candidate SHA, and reruns<br/>the regression only"]]
    review[["reviewer agent runs<br/>/aidd-dev:05-review from the<br/>review base to the candidate<br/>SHA, into review.md"]]
  end
  repeat["Hold a finding an earlier<br/>round's report already lists for<br/>the user's authority"]
  subgraph approve-stage["Approve the reviewed SHA"]
    direction TB
    match["Match the approval in review.md<br/>to the validated SHA"]
    approve(("Wait for outcome approval"))
  end
  approved([Review approves the validated<br/>SHA])
  correction-needed([A check finds a defect or the<br/>SHA changed])
  decision-needed([A finding already acted on<br/>awaits the user's decision])
  diagnosis-invalidated([Independent evidence contradicts<br/>the cause])
  blocked([Agent or required evidence<br/>unavailable])
  entry --> validate
  validate -->|validated| review
  validate -->|fix-needed| repeat
  validate -->|cause-refuted| diagnosis-invalidated
  validate -.->|unverified| blocked
  review -->|review-approves| match
  review -->|fix-needed| repeat
  review -->|cause-refuted| diagnosis-invalidated
  review -.->|cannot-review| blocked
  repeat -->|new| correction-needed
  repeat -.->|already-acted-on| decision-needed
  match -->|current-approval-auto| approved
  match -->|current-approval-interactive| approve
  approve -->|approved| approved
  approve -->|refused| correction-needed
  match -->|candidate-changed| correction-needed
  match -.->|no-matching-report| blocked
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class validate,review agent
  class repeat,match step
  class approve wait
  class approved,correction-needed,diagnosis-invalidated success
  class decision-needed,blocked stop
```

## Rules

- Start a fresh agent for each call of each round.
- Pass debug.md, assert.md and the task folder to each agent.
- Have the validator run a check only when assert.md holds no result for it.
- Have the reviewer record red and green regression evidence in review.md.
