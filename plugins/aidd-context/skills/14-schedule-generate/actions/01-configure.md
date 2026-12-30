# 01 - Configure the task

## Input

The workflow, timing, workspace and intended destination.

## Process

1. Fill the [task prompt](../assets/task-prompt.md) in the user's language with the exact skill names and their numbered handoffs.
   - Input, skill or destination missing: ask the user for it.
2. Read the chosen tool's current official scheduling documentation.
   - Unreachable: name the gap, inventing no command.
3. Prepare the schedule from that documentation, linked in the reply.
   - Timing or delivery unsupported: name the gap, inventing no command.
4. Define a representative input and observable acceptance criteria for the handoffs, the final output and the permitted effects.
5. Return the prompt and the proposed setup, each in its own block.
   - File requested: save the prompt to it.
   - Draft only: stop here.
6. Read [test](02-test.md).

## Output

The proposed configuration and the criteria its trial is judged against.
