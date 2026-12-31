# 01 - Frame

```mermaid
flowchart TD
  entry(["Request, and any refusal handed back"])
  take["Tell a ticket reference from a plain request"]
  ticket[["/aidd-pm:01-ticket-info on the referenced ticket"]]
  original["Write the ticket or request verbatim into ticket.md"]
  branch["Branch off the base per the project's convention, unless already on this task's branch"]
  source["Copy ticket.md verbatim into source.md, then any refusal"]
  shadow[["/aidd-refine:03-shadow-areas on source.md into source-shadow-report.md, its questions left open for spec.md"]]
  spec[["/aidd-pm:04-spec from source.md and source-shadow-report.md into spec.md"]]
  assume["Answer each open question of spec.md on its line: `Assumed: <answer>`"]
  approve(("Wait for contract approval"))
  ready(["spec.md ready"])
  stopped(["Request empty, ticket unavailable or decision unresolved"])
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
  approve -->|refused| source
  assume -->|assumed| ready
  assume -->|undecided| stopped
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class ready success
  class take,original,branch,source,assume step
  class ticket,shadow,spec skill
  class approve wait
  class stopped stop
```

## Rules

- Assume only what a user of the change expects complete within its stated scope, preferring a default the repository already has, and leave a question `undecided` only when the outcome or its actor cannot be told, two explicit requirements conflict, or going on needs an action the transversal rules withhold.
