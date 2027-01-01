# Reading sources

## Read in this order

| # | Source | Tells |
| --- | --- | --- |
| 1 | Manifests, workspace file, lockfile | stack, packages by name, published name |
| 2 | Root README, then any `docs/` | what it does, for whom, domain words |
| 3 | Top-level directories | the shape, who owns what |
| 4 | Entry points the manifests declare | where execution starts |
| 5 | Every file under the VCS platform's own directory | how it ships, what runs on a schedule |
| 6 | What runs before a commit or push, the task commands | the gate commands |
| 7 | Commit rules, contribution guide, AI instructions and rules outside the memory and its synced block | commit types, conventions already covered |
| 8 | Test configuration, one test file | layers, tools, conventions |
| 9 | The code, area by area | what the docs above got wrong |

## How to read

| Source | Read |
| --- | --- |
| The root README | whole |
| Another doc | when a section needs it |
| A monorepo | every workspace, never the root manifest alone |
| A directory name repeated across areas | once |
| A dependency directory, a build output, a path the VCS ignores | never |
| A command or convention | in the file that defines it, and check prose naming one against that file |

## What to keep

| Fact | Keep |
| --- | --- |
| Any | only if the reader rules of [memory-rules](memory-rules.md) keep it |
| Already in the bank | no |
| The brief's `Users`, `Main journey`, `Business rules`, on a setup | only from the repository, else ask, never invent |
| The same three, on a refresh | never offer or ask them, but write what the user says of them |
