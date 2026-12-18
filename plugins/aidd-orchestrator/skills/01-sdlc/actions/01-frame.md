# 01 - Frame

```mermaid
flowchart TD
  entry(["Request, and any refusal handed back"])
  take["Take the request without its mode word"]
  ticket[["/aidd-pm:01-ticket-info on the referenced ticket"]]
  original["Write the ticket or request verbatim into ticket.md"]
  branch["Branch off the base per the project's convention, unless already on this task's branch"]
  source["Copy ticket.md verbatim into source.md, then any refusal"]
  shadow[["/aidd-refine:03-shadow-areas on source.md into source-shadow-report.md, its questions left open for spec.md"]]
  spec[["/aidd-pm:04-spec from source.md and source-shadow-report.md into spec.md"]]
  assume["Answer each open question of spec.md on its line: `Assumed: <answer>`"]
  approve(("Wait for contract approval"))
  ready(["spec.md ready"])
  stopped(["Request empty, ticket unavailable or build undecided"])
  entry --> take
  take -->|ticket| ticket
  take -->|request| original
  take -->|empty| stopped
  ticket -->|found| original
  ticket -->|unavailable| stopped
  original --> branch
  branch --> source
  source --> shadow
  shadow --> spec
  spec --> approve
  approve -->|auto| assume
  approve -->|approved| ready
  approve -->|refused| take
  assume -->|assumed| ready
  assume -->|undecided| stopped
```

## Rules

- Assume only what a user of the change expects complete, never a wider scope, and leave undecided a gap about what to build, a missing actor, a contradiction or a destructive choice.
