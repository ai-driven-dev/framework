# 05 - Conclude

Publish what is all OK, and tell the user what follows.

## Input

The review written.

## Process

1. Take each record with every state ok.
   - The engine publishes it per [engine](../references/engine.md).
   - If it refuses for a capture, keep the record `proposed`.
2. Validate per [engine](../references/engine.md), fix each error line as its `=> fix` says, and repeat until it passes.
3. Raise each sent-back record per [engine](../references/engine.md), then rework it as its comment says, without asking.
4. Write the showcase per [engine](../references/engine.md).
5. Reply in a few short lines, never a recap of the verdicts:
   - what changed, by title
   - what to look at, ending with « la vitrine »
   - the captures the user still saves, by screen and state
   - an error left, in plain words
   - the single next step: look again, else the handoff when the request asked to go that far, else ask what the person builds next, naming journeys or screens only when the request did

## Output

The reply to the user.
