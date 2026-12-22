# Define a flow

- Give the flow one outcome and define its evidence, and end its success route at the root end `done`.
- Group calls by handoff and load a phase when its route is taken.
- Call each capability by name when installed, never search for it at run time.
- Label branches with observable conditions and give loops a way out.
- Write a rule only for what no graph shows, once, in the narrowest scope it governs.
- Put a transversal rule in the flow only when it governs every phase; one that governs a single phase goes in that phase's Rules, and one the graph already draws is deleted.

## Choose each step

| Step | When | Brief |
| --- | --- | --- |
| Skill call | an installed skill already owns the procedure | the input the skill needs |
| Agent call | work that needs a fresh context: an independent judgement, a heavy read kept out of the main thread, parallel work or restricted tools | [brief.md](../assets/brief.md) |
| Human wait | only the user can give the decision | what is decided, with one route per answer; one wait per phase |
| Plain step | glue between calls: read a result, choose a route | none |

- Never judge work in the context that produced it.
- Keep in the main thread any work whose brief would cost more than doing it.
- Name the installed agent that owns the responsibility.

## Prove the work

- Name the report a node writes as `into <file>.md`: `route` refuses any route, but a stop, while a report that a visited phase declares is not in the task folder.
- Declare a report only on a node that every path to every route leaving its phase passes, as the validator checks, so no path can skip it.
- Give a stage that a repair reruns its own phase, so a rerun leaves through the same reports as the first run.
- Give each phase an outcome that stops the run: the runtime caps how often a run enters a phase, then refuses a route back into it; stages sharing one repair phase share its cap.
- Name a copy that must stay faithful as `<file>.md verbatim into <file>.md`: `route` refuses while the second lacks the first's text.
- Give a stage that sends findings to a repair a `repeated` outcome onward for a finding the repair already answered, so a loop ends in a note instead of at the cap; `route` refuses it on a phase's first entry.
- Draw the mode on the wait that asks, as its `auto` route, and route a call by what it observed.
- Name a refusal by its effect: one that sends findings to repair is `refused`, one that changes what to build is `scope-changed` and stops.
