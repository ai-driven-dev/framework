# 02 - Write

Write what the case needs, in this order.

## Input

The case, the engine, the task folder and, for a change, its agreed impact.

## Process

1. If the case starts from the code, read it per [extraction](../references/extraction.md).
   - If it is a link, write it per [elements](../references/elements.md), then read [conclude](03-conclude.md).
2. For a change, raise the versions per [versions](../references/versions.md), removals included.
3. If the user asks for variants of an element, propose and choose.
   - Follow [variants](../references/variants.md).
   - Write the showcase per [engine](../references/engine.md).
   - Give the user the set's page, and ask them to choose, then paste the copied feedback here.
   - Wait for the feedback, then weigh it per [variants](../references/variants.md).
   - Keep the chosen variant per [engine](../references/engine.md).
4. For each element new, extracted, or reached by a change:
   - Skip one already kept above.
   - Write its record per [elements](../references/elements.md), from the [component](../assets/component-template.md) or [asset](../assets/asset-template.md) template.
   - Write its render from the [render](../assets/render-template.html) template when new or its markup changes.
   - A value change rewrites no render: renders read `tokens.css`.
   - For a deprecation, follow [versions](../references/versions.md).
5. Generate the stylesheet per [engine](../references/engine.md).
6. Record in the history each element this run created, per [engine](../references/engine.md).
7. Read [conclude](03-conclude.md).

## Output

The files written and, for a change, the versions raised.
