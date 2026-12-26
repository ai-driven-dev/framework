# 03 - Conclude

Leave foundations that validate, and tell the user what follows.

## Input

The output of [write](02-write.md).

## Process

1. Validate per [engine](../references/engine.md).
2. Fix each error line under `aidd_docs/ui/` as its `=> fix` says.
3. Skip a fix that publishes: the review publishes.
4. Validate again per [engine](../references/engine.md), and repeat until only these remain:
   - errors the [engine](../references/engine.md) says are about the code
   - errors the [engine](../references/engine.md) says another skill owes
   - `warning` lines, which are not errors
5. Write the showcase per [engine](../references/engine.md), in the language the person writes in.
6. Reply with:
   - the tokens and the system written
   - the elements and screens the raise left, for a change
   - an error left, in plain words, never a warning count
   - the `code` files listed, still holding old values, for a change
   - that the code is untouched
   - that each element created or raised is `proposed` until its review
   - the single next step the request still needs: draw the parts screens reuse for a new design, else review what was extracted from the code

## Output

The reply to the user.
