# 02 - Draft

Write the request's title and body from the change.

## Input

The change summary, optional title or body overrides, the `auto` option, and the existing request's body when there is one.

## Process

1. Load the repository's own request template from the locations [request-templates.md](../references/request-templates.md) lists for the VCS tool, checking each path directly since a search can skip hidden folders, else the bundled [pull_request.md](../assets/pull_request.md).
2. Write a short title that names the outcome.
3. Fill each template section from the change summary, following the request practices in `aidd_docs/memory/vcs.md`.
   - Main changes: write them as concise bullets.
   - Verification: write one unchecked checkbox per observable outcome, with its steps nested under it.
   - Changed `**/qa/*.webm` file: link it under the verification section.
   - Existing request: keep each checkbox its author owns, with its state.
4. Apply the overrides.
5. Show the title, body and base, and wait for the user's approval.
   - `auto`: skip this step.
   - Declined: stop.
6. Read [create](03-create.md) for a new request, or [update](04-update.md) for an existing one.

## Output

The title and body, approved unless `auto`.

## Rules

- Never tick or delete a checkbox the author owns, such as a certification.
- Leave out generic test commands and CI summaries.
- Mark each verification that was not run as not run.
