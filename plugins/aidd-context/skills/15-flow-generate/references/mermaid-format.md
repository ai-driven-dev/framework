# Draw a phase

| Part | Format |
| --- | --- |
| Node ID | lowercase kebab-case |
| Step | `step["Do the work"]` |
| Skill call | `step[["/plugin:NN-skill with its input"]]`, or `/skill` for a project skill |
| Agent call | `step[["reviewer agent runs /plugin:NN-skill"]]`: a framework role, `executor`, `explorer`, `reviewer` or `validator`, or a project agent by name |
| Human wait | `step(("Wait for the decision"))` |
| Edge | `step -->\|condition\| next` |
| Parallel branches | `step --> a & b`, then `a & b --> next`: both start at once, and `next` waits for both |
| Agent frame | after the edges, `subgraph <role>-agent ["<role> agent"]`, its calls one per line, then `end` |
| Report | `into <file>.md` in a node's label: the run cannot route on until the task folder holds it |
| Faithful copy | `<file>.md verbatim into <file>.md` in a node's label: the second must hold the first's text |
