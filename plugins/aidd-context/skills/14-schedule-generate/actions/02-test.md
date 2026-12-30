# 02 - Test the task

## Input

The task prompt, test input, acceptance criteria and schedule.

## Process

1. Show the trial:
   - its input;
   - its acceptance criteria;
   - its destination and effects.
2. Ask “Run this trial now?”, then end the turn and wait for the user's answer.
   - Execution already approved explicitly: proceed within the agreed scope, safe retries included.
   - Paper test only: trace valid, empty and invalid inputs through the prompt, report the simulation and stop.
   - Declined: stop.
3. Run the whole chain once in its target runtime, leaving recurrence untouched, until that run completes.
4. Compare each handoff, output and effect with the acceptance criteria.
   - Failure: fix the cause and repeat from step 3 on clean data or with duplicate writes prevented.
   - Unknown outcome: inspect that same run before retrying.
   - Blocked or outside approval: report the unmet criterion and stop.
5. Show the evidence of the one complete run that passed every criterion.
6. Ask “Enable this task at [actual cadence and time zone]?” in the user's language, then end the turn and wait for the answer.
   - Already active: report its state instead.
   - Approved: enable the tested configuration once and verify the next occurrence where visible.
   - Declined: leave the schedule unchanged.

## Output

The observed results and the schedule state, closed by the activation question while its answer is awaited.
