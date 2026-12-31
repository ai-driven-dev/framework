# 02 - Write

Write what the case needs, in this order.

## Input

The case, the engine, the brand direction, the task folder and, for a change, its agreed impact.

## Process

1. If the case starts from the code, read it per [extraction](../references/extraction.md).
2. If the user asks for variants, propose and choose per [variants](../references/variants.md).
   - Write the showcase per [engine](../references/engine.md).
   - Give the user the set's page, and ask them to choose, then paste the copied feedback here.
   - Wait for the feedback, then weigh it per [variants](../references/variants.md).
   - Keep the chosen variant per [engine](../references/engine.md).
3. If no `system.md` exists, write `aidd_docs/ui/system.md` from the [system](../assets/system-template.md) template.
   - Code: answer from step 1's reading.
   - Ask what the code reading leaves open.
   - Scratch: ask the user for each answer, but never about breakpoints.
   - Pick breakpoints from the platforms: phone and desktop for the web.
   - Ask only if the product needs a third, and name it by device, such as tablet at a desk.
4. With a token file in the code, extract its tokens per [engine](../references/engine.md).
   - Settle what is left per [extraction](../references/extraction.md).
5. For a change, raise the versions per [versions](../references/versions.md).
6. Write the tokens not extracted, new or changed.
   - Follow [tokens](../references/tokens.md) and the brand direction.
7. Generate the stylesheet per [engine](../references/engine.md).
8. If this run created `system`, record it per [engine](../references/engine.md).
9. Read [conclude](03-conclude.md).

## Output

The files written and, for a change, the versions raised.
