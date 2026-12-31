# 01 - Frame

```mermaid
flowchart TD
  entry(["Change request, and any refusal handed back"])
  take["Tell a ticket reference from a plain request"]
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
  approve -->|refused| source
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class ready success
  class take,original,branch,source step
  class ticket skill
  class approve wait
  class stopped stop
```
