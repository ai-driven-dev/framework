# 01 - Frame

```mermaid
flowchart TD
  entry(["Bug report, and any refusal handed back"])
  take["Take the report without its mode word"]
  ticket[["/aidd-pm:01-ticket-info on the referenced ticket"]]
  original["Write the ticket or report verbatim into ticket.md"]
  branch["Branch off the base per the project's convention, unless already on this task's branch"]
  source["Copy ticket.md verbatim into source.md, then any refusal"]
  debug[["/aidd-dev:08-debug on source.md, its code read by explorer agents, into debug.md of the task folder"]]
  approve(("Wait for diagnosis approval"))
  ready(["debug.md ready"])
  stopped(["Report empty, ticket unavailable or cause unconfirmed"])
  entry --> take
  take -->|ticket| ticket
  take -->|report| original
  take -->|empty| stopped
  ticket -->|found| original
  ticket -->|unavailable| stopped
  original --> branch
  branch --> source
  source --> debug
  debug -->|confirmed| approve
  debug -->|unconfirmed| stopped
  approve -->|auto| ready
  approve -->|approved| ready
  approve -->|refused| take
```
