# 04 - Write

Let the engine write the review, once, from the copy.

## Input

The copy of each record's verdicts.

## Process

1. Name the review per [review](../references/review.md).
2. Write it per [engine](../references/engine.md), the copy on standard input.
   - It refuses what the person did not decide: ask them, never fill it in.
3. Take from its output the records ok and the records to revise.
   - A record to revise goes back for change, then to review again.
4. Read [conclude](05-conclude.md).

## Output

- The review written.
- The records sent back for change.
