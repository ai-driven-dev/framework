# 03 - Create

Open the approved draft request and label it.

## Input

The approved title, body, head and base, plus any expected remote refs and SHAs from `02-draft`.

## Output

The draft request's URL and number, with its head and base.

## Process

1. If the caller supplied expected refs and SHAs, check the approved head and base against those refs and their current remote SHAs immediately before creation.
   - Mismatch: stop and return the changed ref to the caller.
2. Create the draft via the configured tool, passing the title, body, head and base.
3. When the head prefix maps to a triage label that exists, apply it; skip silently otherwise.
4. Surface the URL, number, head, and base.

## Test

- The request exists as a draft with its base equal to the resolved base.
- A mapped, existing triage label is applied; an absent one is skipped without error.
- The request is reachable at its URL with the head branch as its source.
