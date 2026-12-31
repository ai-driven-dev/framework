# 03 - Characterize

Pin what the code does today, right or wrong.

## Input

The scope to pin, or the approved behaviors whose expectation has no source.

## Process

1. Run the approved behaviors, or every public entry point when there is no list, on representative and edge inputs, and record what they return, throw or write.
   - One reaches a boundary: first replace that dependency per [quality-criteria.md](../references/quality-criteria.md).
   - That dependency has no seam: do not run it, and record it as not tested.
2. Write tests asserting the recorded results, or golden files of them, through public inputs and outputs only.
   - A result breaks a sourced expectation: pin another input, that test already covers it.
3. Put the comment `characterization: current behavior, not validated` on each test or on the group holding them.
4. Replace each volatile value, such as a date, id, path, random value or unspecified order, with a stable placeholder.
5. Run the pinned tests twice on the untouched code, rewrite any pinned test that fails or flickers, and repeat until both runs pass.
6. List each pinned behavior that looks wrong.
7. Read [prove](04-prove.md).

## Output

The pinned tests, their passing run on the untouched code, and each behavior that looks wrong.
