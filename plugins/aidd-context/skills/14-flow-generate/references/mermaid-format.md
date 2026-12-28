# Draw a flow

| Part | Format |
| --- | --- |
| Orientation | `flowchart TD` |
| Node ID | Lowercase kebab-case |
| Entry | `entry(["Input to this graph"])` |
| Root phase | `phase["actions/01-phase.md"]` |
| Phase step | `step["Do the work"]` |
| Skill call | `step[["/plugin:NN-skill with its input"]]`, or `/skill` for a project skill |
| Agent call | `step[["reviewer agent runs /plugin:NN-skill"]]`: a framework role, `executor`, `explorer`, `reviewer` or `validator`, or a project agent by name |
| Human wait | `step(("Wait for the decision"))`, one labeled route per answer |
| Terminal | `ready(["Observable result"])` |
| Root edge | `phase -->\|ready\| next` |
| Phase edge | `step -->\|condition\| ready` |
| Drawing | after the edges, each root phase in one stage `subgraph id ["Stage"]`, each agent call in its `["<name> agent"]` one, then the scaffold's `classDef` and a `class <ids> <kind>` per node |

- Write one declaration or edge per line.
- Draw every skill or agent the flow calls as a call node, never inside a step.
