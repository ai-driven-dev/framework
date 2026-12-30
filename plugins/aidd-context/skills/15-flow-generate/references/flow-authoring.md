# Define a flow

| Step | When |
| --- | --- |
| Skill call | an installed skill already owns the procedure |
| Agent call | work needing a fresh context: an independent judgement, a heavy read, parallel work or restricted tools |
| Human wait | only the user can decide |
| Plain step | glue between calls, or work whose brief would cost more than doing it |

- Group steps into one phase per handoff.
- Label each branch with a condition the step can observe.
- Give a stage that hands findings back a `repeated` outcome onward, for a finding back after its fix.
- Route a wait's refusal back to the step that revises, or on as findings; one that changes what to build is `scope-changed`, a stop.
