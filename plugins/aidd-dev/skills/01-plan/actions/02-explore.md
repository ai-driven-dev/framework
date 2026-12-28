# 02 - Explore

Ground the plan in the codebase.

## Input

The source from capture.

## Process

1. Split what the source touches into non-overlapping areas: a layer, a bounded context, or a feature slice.
2. Explore each area through its own read-only subagent, in parallel, returning facts with path, line and excerpt: the code, its callers, and the tests and data reaching it.
3. Take stock: build the [findings](../references/findings.md) from those facts, and what is missing, links between areas included.
4. Decide what comes next, and read [conclude](03-conclude.md) once nothing is missing or blocking:
   - If something is missing, go back to step 1 with it.
   - If only the user can settle it and it blocks the plan, ask and wait, then go back to step 1.

## Output

The findings.

## Rules

- Name a module only once you or a citing subagent read its code, and place a new one only where the project's placement guards and architecture rules admit it.
