# Define a flow

- Give the flow one outcome and define its evidence, and end its success route at the root end `done`.
- Group calls by handoff and load a phase when its route is taken.
- Leave execution to the capability that owns it, called by name when installed, never searched at run time.
- Label branches with observable conditions and give loops a way out.
- Let a refusal end the phase or return to the step that produces the refused artifact.
- Share authority or resumption rules in a mode reference when they differ by mode.
- Write a rule only for what no graph shows, once, in the narrowest scope it governs.

## Choose each step

| Step | When | Brief |
| --- | --- | --- |
| Skill call | an installed skill already owns the procedure | the input the skill needs |
| Agent call | work that needs a fresh context: an independent judgement, a heavy read kept out of the main thread, parallel work or restricted tools | the goal, the evidence and the skill to run |
| Human wait | only the user can give the decision | what is decided, with one route per answer |
| Plain step | glue between calls: read a result, choose a route | none |

- An agent starts without the conversation: give it everything it needs in the brief.

## Delegate only where it pays

- Never judge work in the context that produced it.
- Keep in the main thread any work whose brief would cost more than doing it.
- Name the installed agent that owns the responsibility.
- Justify each agent call by the fresh context it needs, else make it a skill call or a plain step.

## Deliver a change

- Propose ending a flow that changes the repository with a draft pull request, and let the user decide.
- Commit in the phase that makes the change, so the checks judge that commit and the pull request publishes it.
- Wait for the user before a remote effect the request did not approve.

## Prove the calls

- Where a host's hook shows skill loads and agent spawns, `route` refuses an outcome while a call node on every path to it has no proof since the phase began.
- A call node that names its report as `into <file>.md` is proven only once that file is in the task folder, on every host.
- A call node on only some paths to the outcome is never required.
- A spawn of the host's default subagent proves any agent call, without showing which brief it carried.
- A call of a kind the host does not show is reported unproven, and the route is accepted.
- A call that fails leaves no proof, so a route that needs it stays refused until the call succeeds.
- A route to an end other than `done` stops the run and needs no proof.
- An open run holds its worktree until it ends or its task folder loses flow.json; another task's start then takes the worktree.
- A turn end on an open run is held once per phase, unless `wait` ran right before asking the user: at a wait node, or in any phase of an interactive run.
- A run enters a phase three times at most, then takes an outcome that stops it, so give each phase on a loop one.
- Commit the task folder after the last route, so flow.json records the end it reached.
