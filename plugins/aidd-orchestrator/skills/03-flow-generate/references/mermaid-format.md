# Draw a flow

| Part | Format |
| --- | --- |
| Orientation | `flowchart TD` |
| Node ID | Lowercase kebab-case |
| Entry | `entry(["Input to this graph"])` |
| Root phase | `phase("references/01-phase.md")` |
| Phase step | `step["Call the capability"]` |
| Terminal | `ready([Observable result])` |
| Root edge | `phase -->\|ready\| next` |
| Phase edge | `step -->\|condition\| ready` |

- Write one declaration or edge per line.
- Match each root edge label to a terminal ID in its phase.
- Put constraints outside the diagram only when they apply beyond one step.
