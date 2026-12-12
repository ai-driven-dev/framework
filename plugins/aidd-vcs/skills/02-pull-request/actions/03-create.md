# 03 - Create

Open the draft request and label it.

## Input

The title, body and base, and any expected remote SHAs of the head and base.

## Process

1. When expected SHAs were supplied, check them against the current remote refs.
   - Mismatch: stop and return the changed ref to the caller.
2. Create the request as a draft through the VCS tool, with the base, title and body.
3. Apply the triage label project memory maps the head's prefix to, when that mapping and label exist.
4. Check that the request is a draft on the resolved base, fix it, and repeat until it passes.
5. Return [summary.md](../assets/summary.md) filled with the request's title, link, base and main changes.

## Output

A draft request on the resolved base, and its summary.

## Rules

- Create every request as a draft, which the user promotes.
- Never let a label change the base.
