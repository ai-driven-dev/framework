# 01 - Frame

```mermaid
flowchart TD
  entry(["Bug report, and any refusal handed back"])
  take["Tell a ticket reference from a plain report"]
  ticket[["/aidd-pm:01-ticket-info on the referenced ticket"]]
  original["Write the ticket or report verbatim into ticket.md"]
  branch["Branch off the base per the project's convention, unless already on this task's branch"]
  source["Copy ticket.md verbatim into source.md, then any refusal"]
  debug[["/aidd-dev:08-debug on source.md into debug.md"]]
  approve(("Wait for diagnosis approval"))
  size["Size of the fix in debug.md"]
  ready(["debug.md ready to plan"])
  small(["debug.md ready to fix"])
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
  approve -->|auto| size
  approve -->|approved| size
  approve -->|refused| source
  size -->|large| ready
  size -->|small| small
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class ready,small success
  class take,original,branch,source,size step
  class ticket,debug skill
  class approve wait
  class stopped stop
```

## Rules

- Count a fix as large when it touches more than one module or changes a public contract, and show its size with the diagnosis for the user to overrule.
