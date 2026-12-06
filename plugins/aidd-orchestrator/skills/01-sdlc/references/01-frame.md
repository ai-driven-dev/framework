# Frame the contract

```mermaid
flowchart TD
  entry(["Request, and any refusal or product finding handed back"])
  source["Take the request without its mode word, with every refusal and finding handed back"]
  ticket[["/aidd-pm:01-ticket-info with the referenced ticket"]]
  readiness["Judge whether the resolved source is planning-ready"]
  brainstorm[["/aidd-refine:01-brainstorm on the intent that can change what is built"]]
  spec[["/aidd-pm:04-spec with the resolved source and any brief"]]
  commit[["/aidd-vcs:01-commit what this phase wrote"]]
  approve(("Wait for contract approval"))
  explain["Show where the contract already carries the refused point"]
  contract-ready([Contract for Deliver])
  stopped([Empty request, unavailable ticket or uncommittable contract])
  entry --> source
  source -->|ticket-referenced| ticket
  source -->|no-ticket| readiness
  source -->|empty| stopped
  ticket -->|resolved| readiness
  ticket -->|unavailable| stopped
  readiness -->|planning-ready| commit
  readiness -->|intent-open| brainstorm
  readiness -->|requirements-missing| spec
  brainstorm --> spec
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

- Count a source as planning-ready when it names the artifact to change, states the observable outcome, and leaves open no decision that changes what is built.
