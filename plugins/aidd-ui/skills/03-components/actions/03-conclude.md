# 03 - Conclude

Leave components that validate, and tell the user what was done.

## Input

The engine, the files written and, for a change, the versions raised.

## Process

1. Validate per [engine](../references/engine.md) until it passes.
   - Skip a fix that publishes: the review publishes.
2. Look at every element the change reached per [look](../references/look.md), and fix it.
   - A change reaches each record `bump` lists in `changed`.
   - Hand back only when all are looked at.
3. Write the showcase per [engine](../references/engine.md).
4. Reply with:
   - the elements and screens created or raised, by title
   - the ones the raise left, for a change
   - an error left, in plain words
   - for a change, the parts of the app still holding old values, by their plain names
   - the page of a design tool linked, or now behind its element, by element title
   - that the code is untouched
   - that each element created or raised is `proposed` until its review

## Output

The reply to the user.
