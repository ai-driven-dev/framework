# Review protocol

## Scope

- Review yourself, never with a subagent.
- Review every line of each file a row produces or lists under Accepted names, changed or not, against its source and the code.

## Content

Flag each case with its reason and location.

| Look at | Flag when |
| --- | --- |
| A path | it is missing from the tree |
| A command or a commit type | its defining file, per [reading-sources.md](reading-sources.md), says otherwise, or it would not run |
| A count or a named tool | the manifests or the workspace file say otherwise |
| A claim | the code contradicts it, or it is stale |
| A decision, convention or gotcha in the code | the file omits it |
| A `description` | it no longer says what the file holds, or could name another file |
| A detected capability | it has no file |
| A fact | it belongs in another file |
| A reader rule of [memory-rules.md](memory-rules.md) | a line breaks it |
| A machine rule | never, the script checks it |
| A line the code is silent on | never, memory holds what the code cannot show |

## Structure

| Found | Do |
| --- | --- |
| A file `changes` lists without a `description`, the team's own included | propose one |
| A root file no row produces | keep it, it is the team's |
| A root file under an Accepted name | keep its place and name, it is that row's file |
| A row's file in `internal/` or `external/` | keep it there, the team reads it on demand |
| A folder under `memory/` other than `internal/` and `external/` | list `move <path> to <path>`, move nothing |
