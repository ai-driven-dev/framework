# 01 - Reproduce

Confirm the symptom and capture its smallest trigger, without fixing it.

## Input

The bug, a free-form description or issue number, from the arguments.

## Output

The smallest trigger and what it shows, or why the symptom cannot be reproduced.

## Process

1. **Read.** Read the ticket when the bug is one, for the symptom, the expected behavior and where it was reported.
2. **Reproduce.** Run the symptom's smallest trigger: a command, an input or a test that shows it.
3. **Narrow.** Remove each step of the trigger that the symptom survives without.
4. **Hand off.** Read [debug](02-debug.md) with the trigger.

## Test

- Running the trigger shows the symptom, or the output states why it cannot be reproduced.
- No product file changed.
