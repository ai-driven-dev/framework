# Findings

| Finding | When | Evidence |
| --- | --- | --- |
| Modules touched | always | read in the code, what each becomes responsible for |
| Runtime impact | the feature relies on something outside the repository | validated only when observed in the target environment or its deployment state; a configuration, default or document alone is unverified; absent from that state is missing |
| Regression impact | it changes existing code | behaviours that could break, safety-net phase (yes, no) |
| Architecture impact | it changes how parts connect | the architecture it starts from, the change it intends |
| Documentation impact | always | documents to change and why, or none |
| Docs consulted | an assumption the code cannot settle | official URL, what it settled |
| Project rules | they govern the feature | one-line reason each |
