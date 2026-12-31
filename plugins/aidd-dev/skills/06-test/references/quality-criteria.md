# Quality criteria

What makes a test worth keeping.

## In every project

| Criterion | Rule |
| --- | --- |
| Observable | enters where a caller does, and asserts what the caller sees: a result, an error, a stored state, a message sent |
| Real subject | run the behavior under test for real, never a double of it |
| Not circular | no expected value that only repeats what a double was told to return |
| Named | the name states the behavior and its condition |
| Tolerant | compares a computed decimal within a tolerance, never on its last digits |
| Independent | passes alone, in any order, twice in a row |

## When the project has no convention of its own

| Topic | Default |
| --- | --- |
| What to double | only a boundary: network, clock, randomness, third-party service |
| Where | at a seam: a port, a wrapper module, or the framework's own tool such as fake timers |
| Query, which brings data in | stub it, and assert nothing on the call |
| Command, which acts outside | mock it, and assert the values the subject sent |
| Files and databases | a temporary folder or an isolated instance, before a double |
