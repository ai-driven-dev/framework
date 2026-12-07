# 02 - Draft

Write the request title and body from the change.

## Input

The collected head, base, commits, changed files, any SHA constraints and optional title or body overrides.

## Output

The approved title, body, head and base, with any supplied SHA constraints.

## Process

1. **Template.** Load the request template, the project's own when set, else the bundled [pull_request.md](../assets/pull_request.md).
2. **Write.** Draft a concise title and a body following the template from the change summary. Link every changed `**/qa/*.webm` under the template's testing or verification section.
   - Give the fewest concrete verification steps needed for the changed behavior.
     - State the expected result for each step.
     - Omit generic CI summaries.
     - Label scenarios that were not run.
3. **Confirm.** Show the title, body, and base, apply any overrides, and wait for approval, unless the caller approved draft creation in advance.

## Test

- The body follows the project's template sections when one exists.
- Every changed `**/qa/*.webm` is linked in the body.
- The user, or the caller in advance, approved the title, body, and base before creation.
