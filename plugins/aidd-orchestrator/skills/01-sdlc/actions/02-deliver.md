# 02 - Deliver the candidate

```mermaid
flowchart TD
  entry(["spec.md, task folder, and any implementation findings or refused outcome"])
  triage["Route the entry by what it carries"]
  plan[["/aidd-dev:01-plan from spec.md into plan.md"]]
  approve(("Wait for plan approval"))
  explain["Show where the plan already carries the refused point"]
  batch[["/aidd-dev:10-batch repairs the independent findings in parallel"]]
  executor[["executor agent runs /aidd-dev:02-implement on plan.md or the findings still open, repairs until /aidd-dev:03-assert passes on the committed SHA, written into assert.md, runs /aidd-dev:06-test last when the plan calls for a journey, and commits and pushes with /aidd-vcs:01-commit"]]
  candidate-committed([Pushed candidate SHA with plan.md and a passing assert.md for it])
  contract-gap([spec.md cannot be planned or built as written])
  stopped([Required check, commit or push unavailable])
  entry --> triage
  triage -->|new-spec| plan
  triage -->|independent-findings| batch
  triage -->|dependent-findings| executor
  plan -->|auto| executor
  plan -->|interactive| approve
  plan -->|unplannable| contract-gap
  approve -->|approved| executor
  approve -->|refused| plan
  approve -->|names-what-it-carries| explain
  explain --> approve
  batch --> executor
  executor -->|committed| candidate-committed
  executor -->|contract-gap| contract-gap
  executor -->|blocked| stopped
```

## Rules

- Revise the existing plan.md on a new spec, never write a second one.
- Batch only findings that touch disjoint files, and repair the others together.
- Include architecture conformance in the assertions whenever the project documents its architecture.
