# 01 - Frame the contract

```mermaid
flowchart TD
  entry(["Request, and any refusal or<br/>product finding handed back"])
  subgraph source-stage["Resolve the source"]
    direction TB
    source["Take the request without its<br/>mode word"]
    ticket[["/aidd-pm:01-ticket-info with the<br/>referenced ticket"]]
    save["Save the resolved source, with<br/>every refusal and finding handed<br/>back, as source.md in the task<br/>folder"]
  end
  subgraph frame-stage["Frame the contract when needed"]
    direction TB
    shadow[["/aidd-refine:03-shadow-areas on<br/>source.md"]]
    brainstorm[["/aidd-refine:01-brainstorm<br/>seeded with the open gaps, its<br/>brief kept in the task folder"]]
    assume["Write one answer per remaining<br/>gap under Assumptions in<br/>source.md"]
    answer[["/aidd-refine:03-shadow-areas<br/>writes the agreed answers into<br/>source.md"]]
    size["Size the change in source.md<br/>from it and the codebase map:<br/>small when it edits or adds at<br/>most two source files, tests<br/>aside, and no dependency, else<br/>large"]
    spec[["/aidd-pm:04-spec from source.md<br/>into spec.md"]]
    criteria["Write each behaviour a test can<br/>observe under Acceptance criteria<br/>in source.md"]
  end
  subgraph handoff-stage["Hand off the contract"]
    direction TB
    commit[["/aidd-vcs:01-commit the task<br/>folder"]]
    commit-small[["/aidd-vcs:01-commit the task<br/>folder"]]
    approve(("Wait for contract approval"))
    explain["Show where the contract already<br/>carries the refused point"]
  end
  contract-ready([spec.md committed in the task<br/>folder])
  small-ready([source.md sized small with its<br/>acceptance criteria, committed in<br/>the task folder])
  stopped([Empty request, unavailable<br/>ticket, blocking or unassumable<br/>gaps in auto with their<br/>questions, or uncommittable<br/>contract])
  entry --> source
  source -->|ticket-referenced| ticket
  source -->|no-ticket| save
  source -.->|empty| stopped
  ticket -->|resolved| save
  ticket -.->|unavailable| stopped
  save --> shadow
  shadow -->|no-open-gap| size
  size -->|large| spec
  size -->|small| criteria
  criteria --> commit-small
  commit-small -->|committed| small-ready
  commit-small -.->|cannot-commit| stopped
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
  class source,save,assume,size,criteria,explain step
  class ticket,shadow,brainstorm,answer,spec,commit,commit-small skill
  class approve wait
  class contract-ready,small-ready success
  class stopped stop
```

## Rules

- Create the task folder as `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/` on the first pass and reuse it on every later one.
- Amend the existing source.md and spec.md on re-entry, never write a second one.
- Write source.md from [source-template.md](../assets/source-template.md), then run `node <skill-folder>/scripts/validate-source.cjs <source.md>` from the project and fix each finding.
- Treat a contradiction, ambiguous term, missing actor, missing dependency or missing acceptance criterion as blocking, and any other gap as assumable.
- Stop with the blocking questions and the shadow report path, never answer them yourself.
- Size an interactive run large, so its contract and plan wait for approval.
- Assume once per pass, choosing what a user of the change expects to find complete and usable, never a wider scope.
