# Frame the contract

```mermaid
flowchart TD
  entry(["Request, and any refusal or product finding handed back"])
  source["Take the request without its mode word"]
  ticket[["/aidd-pm:01-ticket-info with the referenced ticket"]]
  save["Save the resolved source, with every refusal and finding handed back, as source.md in the task folder"]
  shadow[["/aidd-refine:03-shadow-areas on source.md"]]
  brainstorm[["/aidd-refine:01-brainstorm seeded with the open gaps, its brief kept in the task folder"]]
  assume["Write one answer per remaining gap under Assumptions in source.md"]
  answer[["/aidd-refine:03-shadow-areas writes the agreed answers into source.md"]]
  spec[["/aidd-pm:04-spec from source.md into the task folder"]]
  commit[["/aidd-vcs:01-commit the task folder"]]
  approve(("Wait for contract approval"))
  explain["Show where the contract already carries the refused point"]
  contract-ready([spec.md committed in the task folder])
  stopped([Empty request, unavailable ticket, blocking or unassumable gaps in auto with their questions, or uncommittable contract])
  entry --> source
  source -->|ticket-referenced| ticket
  source -->|no-ticket| save
  source -->|empty| stopped
  ticket -->|resolved| save
  ticket -->|unavailable| stopped
  save --> shadow
  shadow -->|no-open-gap| spec
  shadow -->|blocking-gaps-auto| stopped
  shadow -->|assumable-gaps-auto| assume
  assume -->|written| shadow
  assume -->|already-assumed| stopped
  shadow -->|open-gaps-interactive| brainstorm
  brainstorm --> answer
  answer -->|written| shadow
  answer -->|declined| stopped
  spec --> commit
  commit -->|auto| contract-ready
  commit -->|interactive| approve
  commit -->|cannot-commit| stopped
  approve -->|approved| contract-ready
  approve -->|refused| source
  approve -->|names-what-it-carries| explain
  explain --> approve
```

## Rules

- Create the task folder as `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/` on the first pass and reuse it on every later one.
- Amend the existing source.md and spec.md on re-entry, never write a second one.
- Treat a contradiction, ambiguous term, missing actor, missing dependency or missing acceptance criterion as blocking, and any other gap as assumable.
- Stop with the blocking questions and the shadow report path, never answer them yourself.
- Assume once per pass, choosing the answer that changes the least, so a gap still open after it stops the run.
