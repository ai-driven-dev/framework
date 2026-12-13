# 01 - Frame the contract

```mermaid
flowchart TD
  entry(["Request, and any refusal or<br/>finding handed back"])
  subgraph source-stage["Source"]
    direction TB
    source["Take the request without its<br/>mode word"]
    ticket[["/aidd-pm:01-ticket-info on the<br/>referenced ticket"]]
    save["Save the source, with what was<br/>handed back, as source.md"]
  end
  subgraph frame-stage["Contract"]
    direction TB
    shadow[["/aidd-refine:03-shadow-areas on<br/>source.md"]]
    brainstorm[["/aidd-refine:01-brainstorm on<br/>the open gaps"]]
    assume["Write one answer per remaining<br/>gap under Assumptions in<br/>source.md"]
    answer[["/aidd-refine:03-shadow-areas<br/>writes the agreed answers into<br/>source.md"]]
    spec[["/aidd-pm:04-spec from source.md<br/>into spec.md"]]
  end
  subgraph handoff-stage["Handoff"]
    direction TB
    commit[["/aidd-vcs:01-commit the task<br/>folder"]]
    approve(("Wait for contract approval"))
    explain["Show where the contract already<br/>carries the refused point"]
  end
  contract-ready([spec.md committed])
  stopped([Run stopped])
  entry --> source
  source -->|ticket-referenced| ticket
  source -->|no-ticket| save
  source -.->|empty| stopped
  ticket -->|resolved| save
  ticket -.->|unavailable| stopped
  save --> shadow
  shadow -->|no-open-gap| spec
  shadow -.->|blocking-gaps-auto| stopped
  shadow -->|assumable-gaps-auto| assume
  assume -->|written| shadow
  assume -.->|already-assumed| stopped
  shadow -->|open-gaps-interactive| brainstorm
  brainstorm --> answer
  answer -->|written| shadow
  answer -.->|declined| stopped
  spec --> commit
  commit -->|auto| contract-ready
  commit -->|interactive| approve
  commit -.->|cannot-commit| stopped
  approve -->|approved| contract-ready
  approve -->|refused| source
  approve -->|names-what-it-carries| explain
  explain --> approve
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class source,save,assume,explain step
  class ticket,shadow,brainstorm,answer,spec,commit skill
  class approve wait
  class contract-ready success
  class stopped stop
```

## Rules

- Write source.md from [source-template.md](../assets/source-template.md) and fix each finding of `node <skill-folder>/scripts/validate-source.cjs <source.md>`.
- In auto, treat only a gap about what to build, a missing target or actor, a contradiction or a destructive choice, as blocking, and any other gap, such as an edge case or how it looks or is worded, its message text, format, naming, layout or flag spelling, as assumable.
- Stop with the blocking questions and the shadow report path, never answer them yourself.
- Assume once per pass what a user of the change expects complete and usable, never a wider scope, and keep each item the request states, unless code or a written decision drops it.
