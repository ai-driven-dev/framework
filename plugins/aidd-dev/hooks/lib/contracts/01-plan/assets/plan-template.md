---
objective: "{{What must be true when done. One sentence.}}"
status: pending
---

<!-- Replace every `{{...}}` with its content, or omit the section, and delete every comment; never add, rename, or reorder one. -->

# Plan: {{title}}

Source: {{file, ticket, or text}}

## Phases

| #   | Phase        | File                         | Depends on |
| --- | ------------ | ---------------------------- | ---------- |
| 1   | {{phase-name}} | [`phase-1.md`](./phase-1.md) | none |
| 2   | {{phase-name}} | [`phase-2.md`](./phase-2.md) | {{earlier phase numbers, or `none`}} |

## Impact

| Category | Verdict and evidence | Handled in |
| -------- | -------------------- | ---------- |
| {{runtime, architecture, documentation}} | {{verdict and its evidence, or `none`}} | {{phase, or `none`}} |

## Regression

<!-- Or a single `none` row. -->

| Existing behaviour that could break | Guarded in |
| ----------------------------------- | ---------- |
| {{behaviour, or `none`}} | {{phase, or `none`}} |

## External sources

<!-- Omit if none. -->

| URL   | What it settled   |
| ----- | ----------------- |
| {{url}} | {{what it settled}} |

## Rules

<!-- Omit if none. -->

| Rule   | Why it applies |
| ------ | -------------- |
| {{rule}} | {{why}} |

## Decisions

<!-- Architecture-magnitude only, one you'd regret reversing, or one a project rule decides or sets aside. Omit if none. -->

| Decision   | Why   | Rule   |
| ---------- | ----- | ------ |
| {{decision}} | {{why}} | {{the project rule it follows or sets aside, in the rule's own words, or `none`}} |
