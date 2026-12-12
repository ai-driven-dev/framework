# Draw a flow

| Part | Format |
| --- | --- |
| Orientation | `flowchart TD` |
| Node ID | Lowercase kebab-case |
| Entry | `entry(["Input to this graph"])` |
| Root phase | `phase["actions/01-phase.md"]` |
| Phase step | `step["Do the work"]` |
| Skill call | `step[["/plugin:NN-skill with its input"]]`, or `/skill` for a project skill |
| Agent call | `step[["reviewer agent runs /plugin:NN-skill"]]`, the label led by `<name> agent`: a framework role, `executor`, `explorer`, `reviewer` or `validator`, or a project agent by name |
| Parallel work | `step[["explorer agent per module, in parallel, maps its risks"]]`, one call node |
| Human wait | `step(("Wait for the decision"))`, one labeled route per answer |
| Terminal | `ready([Observable result])` |
| Box | `subgraph review-stage["Review the change"]`, `direction TB`, its steps, `end` |
| Root edge | `phase -->\|ready\| next` |
| Phase edge | `step -->\|condition\| ready` |
| Stop edge | `step -.->\|condition\| blocked`, dotted into any end but `done` and the phase ends routed to one |
| Color | `class <ids> <kind>`: `input`, `phase`, `step`, `skill` or `agent` for a call, `wait`, `success` or `stop`, with the scaffold's `classDef` |

- Write one declaration or edge per line.
- Draw every skill or agent the flow calls as a call node, never inside a step.
- Name the report a call writes as `into <file>.md`, so the run refuses to route on until it is in the task folder.
- Name that report as the called skill's contract scope holds it, such as a shadow report ending in `-shadow-report.md`, or no route gate or turn-end check judges it (FLOW-10).
- Call skills and agents only, never another flow.
