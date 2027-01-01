# 02 - Design

```mermaid
flowchart TD
  entry(["worklist.md"])
  next["Take the next open row of worklist.md"]
  brand[["/aidd-ui:01-brand with the row"]]
  foundations[["/aidd-ui:02-foundations with the row"]]
  journeys[["/aidd-ui:04-journeys with the row"]]
  components[["/aidd-ui:03-components with the row"]]
  screens[["/aidd-ui:05-screens with the row"]]
  close["Mark the row done, or dropped with its reason"]
  ask(("Wait for the answer the skill asks for"))
  designed(["No open row"])
  stopped(["aidd-ui missing, or request dropped"])
  entry --> next
  next -->|brand| brand
  next -->|foundations| foundations
  next -->|journeys| journeys
  next -->|components| components
  next -->|screens| screens
  next -->|none| designed
  next -->|unavailable| stopped
  brand --> close
  foundations --> close
  journeys --> close
  components --> close
  screens --> close
  close -->|closed| next
  close -->|question| ask
  ask -->|approved| next
  ask -->|refused| next
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class designed success
  class next,close step
  class brand,foundations,journeys,components,screens skill
  class ask wait
  class stopped stop
```

## Rules

- When a skill stops on a missing piece, open a row for it before this one.
- Keep a row open while its skill waits for an answer, and run that skill on with it.
- Take the next row in the same turn a skill ends.
- Leave each row only to judge to the review.
