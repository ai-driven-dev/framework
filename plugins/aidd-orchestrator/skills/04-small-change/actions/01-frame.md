# 01 - Frame the request

```mermaid
flowchart TD
  entry(["Request"])
  subgraph source-stage["Source"]
    direction TB
    save["Save the request without its<br/>mode word as source.md"]
    judge["Check source.md names what to<br/>change and how to know it is done"]
    assume["Write one answer per gap under<br/>Assumptions in source.md"]
    ask(("Wait for the gaps' answers"))
  end
  framed([source.md holds a clear request])
  needs-sdlc([Request unclear on what to<br/>change, or a feature])
  stopped([Request empty or gaps declined])
  entry --> save
  save -->|saved| judge
  save -.->|empty| stopped
  judge -->|clear| framed
  judge -->|how-gaps-auto| assume
  judge -->|how-gaps-interactive| ask
  judge -.->|what-gap-or-feature| needs-sdlc
  ask -->|answered| assume
  ask -.->|declined| stopped
  assume --> framed
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class save,judge,assume step
  class ask wait
  class framed success
  class needs-sdlc,stopped stop
```

## Rules

- Write source.md as a `# Source: <title>` line, a `- Origin: request` line, the request under `## Request`, and each answer under `## Assumptions` as `- <gap>: <answer>`.
- Treat a gap about what to change or how to know it is done as a what-gap, and a gap about how it looks or is worded as a how-gap.
- Take what-gap-or-feature when the request needs a spec or a plan, and name `/aidd-orchestrator:01-sdlc` as the flow to run instead, never run it.
