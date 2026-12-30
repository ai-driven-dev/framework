# 01 - Prepare

Settle the case, the persona and the journeys.

## Input

The request.

## Process

1. Find the engine per [engine](../references/engine.md).
   - If it is missing, stop and say so.
2. Read `aidd_docs/ui/` and the UI code, then name the [case](../references/cases.md).
3. Take the task folder per [engine](../references/engine.md).
4. Settle the persona:
   - A brief under `aidd_docs/` describing one: propose it as written.
   - Otherwise draft one from the request: who, and what they want.
   - Nothing describes the product: ask what it is, and for whom.
   - Offer no invented product.
   - Ask it alone.
5. Settle the journeys, for that persona, as the [case](../references/cases.md) says.
   - The task folder holds the need, as a spec or stories: take it as the request.
   - A change the request names in full: go on, conclude asks for agreement.
   - Else show them, and wait for the user's agreement: if it is refused, stop.
6. Read [write](02-write.md).

## Output

The case, the engine, the task folder, the persona and the journeys.
