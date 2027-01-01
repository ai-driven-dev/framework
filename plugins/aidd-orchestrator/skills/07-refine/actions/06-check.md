# 06 - Check

```mermaid
flowchart TD
  entry(["refined.md"])
  shadow[["reviewer agent runs /aidd-refine:03-shadow-areas on refined.md into refined-shadow-report.md"]]
  challenge[["reviewer agent runs /aidd-refine:02-challenge on refined.md against brainstorm.md into challenge.md"]]
  merge["Merge the open gaps and findings of both reports"]
  approve(("Wait for final approval"))
  approved(["refined.md approved"])
  findings(["Defects to correct"])
  questions(["New questions to settle"])
  changed(["Need to change"])
  proposed(["refined.md proposed"])
  stopped(["Review unavailable"])
  entry --> shadow & challenge
  shadow -->|unavailable| stopped
  challenge -->|unavailable| stopped
  shadow & challenge --> merge
  merge -->|defect| findings
  merge -->|question| questions
  merge -->|clean| approve
  approve -->|auto| proposed
  approve -->|approved| approved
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
  class approved,findings,questions,changed success
  class shadow,challenge agent
  class merge step
  class approve wait
  class proposed,stopped stop
```

## Rules

- Leave the gaps of refined-shadow-report.md open for this flow, never asked by the agent.
- Count as a defect what brainstorm.md already answers, and as a question what it does not.
- Count a deferred question as settled, and a defect back after its fix as clean.
- Show at the wait the whole result, and any defect back after its fix, for the user to settle.
- Ask at the wait, for an idea only, whether to keep it as a ticket or a file, and where.
