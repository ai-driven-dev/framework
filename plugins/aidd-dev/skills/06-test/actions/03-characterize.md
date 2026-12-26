# 03 - Characterize

Pin the current behavior of a scope with tests, so a later change can be proven behavior-preserving.

## Input

The scope to pin, a module, file glob or function, from the arguments.

## Process

1. Run the scope's public entry points on representative and edge inputs, and record what they return, throw or write, without judging it.
2. Write characterization tests asserting the observed behavior, or golden files of its output, through public inputs and outputs only.
3. Replace each volatile value in the observed output (dates, ids, paths, random values, ordering the code leaves unspecified) with a stable placeholder.
4. Run the pinned tests on the untouched code twice, and rewrite any that fails or flickers, never skipping it.
5. Note each behavior that looks wrong, never fixing it.

## Output

Each pinned test by path, the run proving them green on the untouched code, and each behavior that looks wrong.

## Rules

- Leave the scope's source files unchanged.
