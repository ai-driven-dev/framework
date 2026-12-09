# 02 - Explore

Ground the plan in the codebase.

## Input

The source from capture.

## Process

1. Split what the source touches into areas that do not overlap: a layer, a bounded context, or a feature slice.
2. Have one read-only subagent per area explore it, all at once, and return the facts it finds, each with path, line and excerpt: the code, its callers, and the tests and test data that reach it.
3. Take stock: build the [findings](../references/findings.md) from those facts, what each establishes with its evidence, and what is missing, including what links two areas.
4. Decide what comes next:
   - If something is missing, go back to step 1 with it.
   - If only the user can settle it and it blocks the plan, ask and wait, then go back to step 1.
   - Otherwise read [conclude](03-conclude.md).

## Output

The findings: modules touched, the impact, the rules, and the docs checked.

## Rules

- Name a module only after its code was read, by you or by a subagent citing it, and place a new one only where the project's placement guards and architecture rules admit it.
