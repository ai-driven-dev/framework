# 01 - Reproduce the symptom

## Input

The report, including any known trigger, expected behavior and affected environment.

## Process

1. Identify the difference between expected and observed behavior.
2. Run the smallest available scenario that can show the difference.
3. Capture the exact trigger, environment, result and relevant traces.
   - Intermittent symptom: record the conditions under which it appears.
   - Reproduction unavailable: use existing observations if they can distinguish plausible causes.
   - No usable evidence: record the missing input, access or observation that blocks diagnosis.
4. Read [debug](02-debug.md) for usable evidence or [report](04-report.md) for a blocker.

## Output

The reproduction or usable observations, or a diagnosis blocked on a named prerequisite.
