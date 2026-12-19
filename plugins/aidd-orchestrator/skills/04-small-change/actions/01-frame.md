# 01 - Frame

```mermaid
flowchart TD
  entry(["Change request, and any refusal handed back"])
  take["Take the request without its mode word"]
  ticket[["/aidd-pm:01-ticket-info on the referenced ticket"]]
  original["Write the ticket or request verbatim into ticket.md"]
  branch["Branch off the base per the project's convention, unless already on this task's branch"]
  source["Copy ticket.md verbatim into source.md, then any refusal and a Done-when line"]
  approve(("Wait for source approval"))
  ready(["source.md ready"])
  stopped(["Request empty, ticket unavailable or change unclear"])
  entry --> take
  take -->|ticket| ticket
  take -->|request| original
  take -->|empty| stopped
  ticket -->|found| original
  ticket -->|unavailable| stopped
  original --> branch
  branch --> source
  source -->|stated| approve
  source -->|unclear| stopped
  approve -->|auto| ready
  approve -->|approved| ready
  approve -->|refused| take
```

## Rules

- Stop on a request that names no clear change: it belongs to the sdlc flow.
