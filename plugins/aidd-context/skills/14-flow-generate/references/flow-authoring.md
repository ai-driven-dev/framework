# Define a flow

- Give the flow one outcome and define its evidence.
- Group calls by handoff and load a phase when its route is taken.
- Leave execution to the capability that owns it.
- Label branches with observable conditions and give loops a way out.
- Let a refusal end the phase or return to the step that produces the refused artifact.
- Share authority or resumption rules in a mode reference when they differ by mode.

## Choose each step

| Step | When | Brief |
| --- | --- | --- |
| Skill call | an installed skill already owns the procedure | the input the skill needs |
| Agent call | a responsibility below, or work that needs a fresh context: an independent judgement, a heavy read kept out of the main thread, parallel work or restricted tools | the goal, the evidence and the skill to run |
| Human wait | only the user can give the decision | what is decided, with one route per answer |
| Plain step | glue between calls: read a result, choose a route | none |

- An agent starts without the conversation: give it everything it needs in the brief.

## Give each responsibility to its agent

| Responsibility | Agent |
| --- | --- |
| Answer a scoped codebase question with sources | `explorer` |
| Implement assigned work and verify it | `executor` |
| Confirm the outcome meets its acceptance criteria | `validator` |
| Review quality, coherence and needless complexity | `reviewer` |
| Challenge an outcome whose aim itself may be wrong | `reviewer`, briefed with the challenge skill |

- Delegate each of these responsibilities to its agent, whatever the size of the change.
- Replace a role with a project agent only when that agent owns the concern.
- Keep in the main thread only the glue between calls and the steps that need the user.
