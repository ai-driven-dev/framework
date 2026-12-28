# Variants

A variant is another way to build one element.

## Set

- Name the set after the element, such as its id.
- It holds the record and the render, at their paths under `aidd_docs/ui/`.
- The render is the preview: no other file is needed.

## Axes

An axis is one choice in how the element is built.

- Take it from the element: its variants, states, density, keyboard driving.
- Keep the same states in every variant, so they compare.
- Use tokens only, never a literal.

## Feedback

- Read the entry with `set`, and leave record entries.
- Read a comment against the state it names.
- Keep: a candidate as it is.
- Discard: out.
- Revise: a lead whose comment says what to change.
- No verdict: not looked at, so ask before deciding.
- Several kept: keep the one with fewer states.
- Only revise: revise per the comments, then write the showcase again.
