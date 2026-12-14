# 02 - Explore

Ground the plan in the codebase.

## Input

The source from capture.

## Process

1. Read the code the source touches and gather the [findings](../references/findings.md).
2. Take stock: what each finding establishes with its evidence, and what is missing.
3. Decide what comes next:
   - If something is missing, go back to step 1 with it.
   - If only the user can settle it and it blocks the plan, ask and wait, then go back to step 1.
   - Otherwise read [conclude](03-conclude.md).

## Output

The findings: files to modify, create, and delete, the impact, the rules, and the docs checked.

## Rules

- Name a file to modify or delete only after reading it.
- Name a file to create only in a folder that the project's placement guards and architecture rules admit, read first.
