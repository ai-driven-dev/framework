# 04 - Update

Change an existing request's title or body.

## Input

The existing request, and either the new title and body or a targeted edit.

## Process

1. Read the request's current title and body.
2. Write the change.
   - Targeted edit: change only the part it names.
   - New title and body: replace the current ones.
3. Save the title and body through the VCS tool.
4. Check that the content outside the change and each checkbox its author owns are unchanged, fix it, and repeat until it passes.
5. Return [summary.md](../assets/summary.md) filled with the request's title, link, base and main changes.

## Output

The request carries the change, and its summary.

## Rules

- Never change the request's base or draft state.
