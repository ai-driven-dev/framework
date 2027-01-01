# 06 - Review

```mermaid
flowchart TD
  entry(["SHA range, scope.md and pin.md"])
  review[["reviewer agent runs /aidd-dev:05-review on the code and functional axes over the SHA range against scope.md and pin.md into review.md"]]
  approve(("Wait for outcome approval"))
  verdict["Tell whether a finding came back after its fix"]
  cleared(["Cleared"])
  findings(["Findings"])
  repeated(["Findings back after their fix"])
  stopped(["Scope wrong, scope changed or review unavailable"])
  entry --> review
  review -->|unavailable| stopped
  review -->|scope-wrong| stopped
  review -->|met| approve
  review -->|findings| findings
  approve -->|auto| verdict
  approve -->|approved| verdict
  approve -->|refused| findings
  approve -->|scope-changed| stopped
  verdict -->|none| cleared
  verdict -->|back| repeated
  subgraph reviewer-agent ["reviewer agent"]
    review
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class cleared,findings,repeated success
  class verdict step
  class review agent
  class approve wait
  class stopped stop
```

## Rules

- The SHA range is the whole branch, or after a fix only the fix's commits unless that pass finds a new reproduced finding.
- Check that the pinned tests of pin.md are untouched since its commit.
- Give as criteria that the axis of scope.md is met, that no behavior pin.md pins changed and that nothing outside the scope changed.
- An unmet criterion goes back to deliver, and any other finding only with an input that reproduces it and that already exists in the request's source (scope.md, pin.md), the tests or the fixtures: mark it reproduced, with that input.
- Keep any other finding out of the findings, as a theoretical limit or as a question only the user can settle: show the questions at the wait, and leave both for publish to list in the pull request notes.
- A finding back after its fix is not new: route met, and let verdict tell it.
- Hand deliver the findings as the brief's Findings to answer, with the path of review.md.
- Turn each objection of a refused outcome into a finding.
