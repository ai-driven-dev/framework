# 01 - Frame

```mermaid
flowchart TD
  entry(["Bug report, and any refusal handed back"])
  take["Take the report without its mode word"]
  ticket[["/aidd-pm:01-ticket-info on the referenced ticket"]]
  source["Copy the ticket or report verbatim into source.md, then any refusal"]
  debug[["/aidd-dev:08-debug on source.md, its code read by explorer agents, into debug.md"]]
  approve(("Wait for diagnosis approval"))
  ready([debug.md ready])
  stopped([Report empty, ticket unavailable or cause unconfirmed])
  entry --> take
  take -->|ticket| ticket
  take -->|report| source
  take -->|empty| stopped
  ticket -->|found| source
  ticket -->|unavailable| stopped
  source --> debug
  debug -->|auto| ready
  debug -->|interactive| approve
  debug -->|unconfirmed| stopped
  approve -->|approved| ready
  approve -->|refused| take
```
