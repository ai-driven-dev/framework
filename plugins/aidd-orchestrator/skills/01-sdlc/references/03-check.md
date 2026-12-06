# Check the candidate independently

```mermaid
flowchart TD
  entry(["spec.md, plan.md, assert.md, candidate SHA and task folder"])
  validate[["validator agent confirms assert.md passes for the candidate SHA, then checks the candidate against spec.md, its criteria and the mandatory checks"]]
  review[["reviewer agent runs /aidd-dev:05-review on the code and relevancy axes with the acceptance evidence, into review.md"]]
  challenge[["reviewer agent runs /aidd-refine:02-challenge on the outcome and the request, into challenge.md"]]
  reopen["Keep a finding only when it contradicts the contract, else carry it onto the request as a note"]
  repeat["Hold any finding already acted on for the user's authority"]
  route["Route each finding by what it is about"]
  artifacts["Check that the task folder holds source.md, spec.md, plan.md, assert.md, review.md and challenge.md for the candidate"]
  outcome["Gather the outcome with its notes"]
  approve(("Wait for outcome approval"))
  explain["Show where the outcome already carries the refused point"]
  outcome-trusted([Trusted outcome with its notes])
  product-findings([Product or contract findings for Frame])
  implementation-findings([Implementation findings for Deliver])
  decision-needed([A finding already acted on awaits the user's decision])
  stopped([Agent, evidence or report unavailable])
  entry --> validate
  validate -->|passes| review
  validate -->|fails| repeat
  validate -->|unavailable| stopped
  review -->|clears| challenge
  review -->|findings| repeat
  review -->|unavailable| stopped
  challenge -->|trustworthy| artifacts
  challenge -->|findings| reopen
  challenge -->|unavailable| stopped
  reopen -->|contradicts-contract| repeat
  reopen -->|noted| artifacts
  repeat -->|new| route
  repeat -->|already-acted-on| decision-needed
  route -->|product| product-findings
  route -->|implementation| implementation-findings
  artifacts -->|complete| outcome
  artifacts -->|frame-report-missing| product-findings
  artifacts -->|deliver-report-missing| implementation-findings
  artifacts -->|check-report-missing| validate
  artifacts -->|missing-after-rerun| stopped
  outcome -->|auto| outcome-trusted
  outcome -->|interactive| approve
  approve -->|approved| outcome-trusted
  approve -->|refused-build| implementation-findings
  approve -->|refused-scope| product-findings
  approve -->|names-what-it-carries| explain
  explain --> approve
```

## Rules

- Start a fresh agent for each call of each round.
- Rerun Check once for a missing Check report, then stop.
