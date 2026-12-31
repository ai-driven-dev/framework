---
name: 06-test
description: Write and iterate developer-side tests until they pass, validate a user journey end to end in the browser, or pin a scope's current behavior before refactoring it. Use when the user wants to add coverage, find what's untested, walk a flow while building it, or characterize code. Do NOT use for independent acceptance QA or reviewer evidence, auditing test health, or debugging a failure.
argument-hint: scope | journey
---

# Skill: test

Find untested behavior and iterate tests until they pass, drive a full user journey through the browser and check each step, or pin a scope's current behavior before a change.

## Actions

| #   | Action         | When to use                                                     |
| --- | -------------- | -------------------------------------------------------------- |
| 01  | [01-test.md](actions/01-test.md) | Find untested behaviors and write or iterate tests until they pass |
| 02  | [02-test-journey.md](actions/02-test-journey.md) | Validate a full user journey end-to-end in the browser         |
| 03  | [03-characterize.md](actions/03-characterize.md) | Pin the current behavior of a scope before changing it         |

Pick the one action matching the intent; never default to `01`. Triggers like "write tests" or "what's untested" route to `01`, "test the user journey" or "end-to-end" to `02`, "characterize", "pin the behavior" or "golden test" to `03`. Ask one question when the intent is ambiguous.
Before running an action, read its file in `actions/`, not only the table or assets.

## Transversal rules

- One action per run: follow only the matching action file.
- Functional behavior only: never couple a test to implementation details.
- Never compromise quality for speed.
