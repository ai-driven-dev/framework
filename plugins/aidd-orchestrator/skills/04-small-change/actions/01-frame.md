# 01 - Frame

```mermaid
flowchart TD
  entry(["Change request, and any refusal handed back"])
  take["Take the request without its mode word"]
  ticket[["/aidd-pm:01-ticket-info on the referenced ticket"]]
  source["Copy the ticket or request verbatim into source.md, then any refusal and a Done when line"]
  approve(("Wait for source approval"))
  ready([source.md ready])
  stopped([Request empty, ticket unavailable or change unclear])
  entry --> take
  take -->|ticket| ticket
  take -->|request| source
  take -->|empty| stopped
  ticket -->|found| source
  ticket -->|unavailable| stopped
  source -->|auto| ready
  source -->|interactive| approve
  source -->|unclear| stopped
  approve -->|approved| ready
  approve -->|refused| take
```

## Rules

- Stop on a request that names no clear change: it belongs to the sdlc flow.
