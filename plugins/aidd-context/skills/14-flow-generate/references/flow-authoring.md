# Define a flow

- Give the flow one outcome and define its evidence.
- Group calls by handoff and load a phase when its route is taken.
- Leave execution to the capability that owns it: call each installed skill or agent by name, never a plain step or a run-time search in its place.
- Label branches with observable conditions and give loops a way out.
- Let a refusal end the phase or return to the step that produces the refused artifact.
- Share authority or resumption rules in a mode reference when they differ by mode.
- Write a rule only for what no graph shows, once, in the narrowest scope it governs.
- Name in the description what the flow delegates or isolates, so a small model keeps the chain on a small change.
- Check each artifact the flow must leave at the start of its last phase, and send a missing one back to its phase once.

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
