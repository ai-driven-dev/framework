# Deliver the candidate

```mermaid
flowchart TD
  entry(["Contract, and any implementation findings or refused outcome"])
  triage["Route the entry by what it carries"]
  plan[["/aidd-dev:01-plan from the contract and any refusal"]]
  approve(("Wait for plan approval"))
  explain["Show where the plan already carries the refused point"]
  batch[["/aidd-dev:10-batch repairs the independent findings in parallel"]]
  executor[["executor agent runs /aidd-dev:02-implement on the plan or findings, repairs until /aidd-dev:03-assert passes, runs /aidd-dev:06-test last when the plan calls for a journey, then commits and pushes with /aidd-vcs:01-commit"]]
  candidate-committed([Clean committed candidate pushed])
  contract-gap([Contract cannot be planned or built as written])
  stopped([Required check, commit or push unavailable])
  entry --> triage
  triage -->|contract| plan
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

- Batch only findings that touch disjoint files, and repair the others together.
- Include architecture conformance in the assertions whenever the project documents its architecture.
