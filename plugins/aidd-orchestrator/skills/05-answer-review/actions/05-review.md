# 05 - Review

```mermaid
flowchart TD
  entry(["Commit range and triage.md"])
  review[["reviewer agent runs /aidd-dev:05-review on the code axis over the commit range into review.md"]]
  challenge[["reviewer agent runs /aidd-refine:02-challenge on the commit range against triage.md into challenge.md"]]
  merge["Merge and deduplicate the reproduced findings of review.md and challenge.md"]
  approve(("Wait for outcome approval"))
  verdict["Tell whether a finding came back after its fix"]
  cleared(["Cleared"])
  findings(["Findings"])
  repeated(["Findings back after their fix"])
  stopped(["Triage wrong, scope changed or review unavailable"])
  entry --> review & challenge
  review -->|unavailable| stopped
  review & challenge --> merge
  challenge -->|triage-wrong| stopped
  challenge -->|unavailable| stopped
  merge -->|met| approve
  merge -->|findings| findings
  approve -->|auto| verdict
  approve -->|approved| verdict
  approve -->|refused| findings
  approve -->|scope-changed| stopped
  verdict -->|none| cleared
  verdict -->|back| repeated
  subgraph reviewer-agent ["reviewer agent"]
    review
    challenge
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class cleared,findings,repeated success
  class merge,verdict step
  class review,challenge agent
  class approve wait
  class stopped stop
```

## Rules

- The commit range is the one triage.md records, or after a fix only the fix's commits unless that pass finds a new reproduced finding.
- Challenge that each fix group of triage.md is fixed and no thread's answer is contradicted, reporting nothing outside the review.
- A finding goes back to deliver only with an input that reproduces it and that already exists in the request's source (the review threads, triage.md), the tests or the fixtures.
- Any other finding is a theoretical limit: keep it out of the findings, for publish to list in the pull request notes.
- Each agent's brief states this rule and asks it to mark each finding reproduced (with the input) or limit.
- A finding back after its fix is not new: route met, and let verdict tell it.
- Hand deliver the merged findings as the brief's Findings to answer, with each report path.
- Turn each objection of a refused outcome into a finding.
