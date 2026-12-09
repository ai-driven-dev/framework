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
| Parallel work | `step[["explorer agent per module, in parallel, maps its risks"]]`, one call node |
| Human wait | `step(("Wait for the decision"))`, one labeled route per answer |
| Terminal | `ready([Observable result])` |
| Root edge | `phase -->\|ready\| next` |
| Phase edge | `step -->\|condition\| ready` |

- Write one declaration or edge per line.
- Draw every skill or agent the flow calls as a call node, never inside a step.
- Open each call node with what it calls, `/plugin:NN-skill`, `/skill` or `<name> agent`, so the run can prove the call.
- Name the report a call writes as `into <file>.md`, so the run can find it in the task folder.
- Call skills and agents only, never another flow.
