# Draw a flow

| Part | Format |
| --- | --- |
| Orientation | `flowchart TD` |
| Node ID | Lowercase kebab-case |
| Entry | `entry(["Input to this graph"])` |
| Root phase | `phase("references/01-phase.md")` |
| Phase step | `step["Do the work"]` |
| Skill call | `step[["/plugin:NN-skill with its input"]]`, or `/skill` for a project skill |
| Agent call | `step[["reviewer agent runs /plugin:NN-skill"]]`: a framework role, `executor`, `explorer`, `reviewer` or `validator`, or a project agent by name |
| Parallel work | `step[["explorer agent per module, in parallel, maps its risks"]]`, one call node |
| Human wait | `step(("Wait for the decision"))`, one labeled route per answer |
| Terminal | `ready([Observable result])` |
| Root edge | `phase -->\|ready\| next` |
| Phase edge | `step -->\|condition\| ready` |

- Write one declaration or edge per line.
- Draw every skill or agent the flow calls as a call node, never inside a step.
- Call skills and agents only, never another flow.
- Match each root edge label to a terminal ID in its phase.
- Put constraints outside the diagram only when they apply beyond one step.
