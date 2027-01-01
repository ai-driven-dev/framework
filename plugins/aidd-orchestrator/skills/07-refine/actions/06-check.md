# 06 - Check

```mermaid
flowchart TD
  entry(["refined.md"])
  shadow[["reviewer agent runs /aidd-refine:03-shadow-areas on refined.md into refined-shadow-report.md"]]
  challenge[["reviewer agent runs /aidd-refine:02-challenge on refined.md against brainstorm.md into challenge.md"]]
  merge["Merge the open gaps and findings of both reports"]
  approve(("Wait for final approval"))
  accept["Add each answer the user accepted to refined.md"]
  approved(["refined.md approved"])
  findings(["Defects to correct"])
  changed(["Need to change"])
  proposed(["refined.md proposed"])
  stopped(["Review unavailable"])
  entry --> shadow & challenge
  shadow -->|unavailable| stopped
  challenge -->|unavailable| stopped
  shadow & challenge --> merge
  merge -->|defect| findings
  merge -->|no-defect| approve
  approve -->|auto| proposed
  approve -->|approved| accept
  accept --> approved
  approve -->|refused| findings
  approve -->|scope-changed| changed
  subgraph reviewer-agent ["reviewer agent"]
    shadow
    challenge
  end
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class approved,findings,changed success
  class shadow,challenge agent
  class merge,accept step
  class approve wait
  class proposed,stopped stop
```

## Rules

- Count as a defect only what contradicts brainstorm.md or leaves out something it settles, and as a question any other gap or finding.
- Count a deferred question as settled, and a defect back after its fix as no defect.
- Show at the wait the whole result, each open question with the answer or the deferral you would take, and any defect back after its fix.
- Take as a refusal only a change beyond the answers shown, that change being the finding to correct.
- Ask where to keep the result only for an idea told in words, never for a file or a ticket.
- List in refined.md, on an `auto` route, each question still open.
- Keep the challenge of the idea in challenge.md, this one added as its next round.
