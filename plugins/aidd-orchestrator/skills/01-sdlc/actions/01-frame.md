# 01 - Frame

```mermaid
flowchart TD
  entry(["Request, and any refusal handed back"])
  take["Take the request without its mode word"]
  ticket[["/aidd-pm:01-ticket-info on the referenced ticket"]]
  source["Copy the ticket or request verbatim into source.md, then any refusal"]
  shadow[["/aidd-refine:03-shadow-areas on source.md"]]
  spec[["/aidd-pm:04-spec from source.md and the shadow report into spec.md"]]
  assume["Answer each open question of spec.md with an assumption"]
  approve(("Wait for contract approval"))
  ready([spec.md ready])
  stopped([Request empty, ticket unavailable or build undecided])
  entry --> take
  take -->|ticket| ticket
  take -->|request| source
  take -->|empty| stopped
  ticket -->|found| source
  ticket -->|unavailable| stopped
  source --> shadow
  shadow --> spec
  spec -->|auto| assume
  spec -->|interactive| approve
  assume -->|assumed| ready
  assume -->|undecided| stopped
  approve -->|approved| ready
  approve -->|refused| take
```

## Rules

- Assume only what a user of the change expects complete, never a wider scope, and leave undecided a gap about what to build, a missing actor, a contradiction or a destructive choice.
