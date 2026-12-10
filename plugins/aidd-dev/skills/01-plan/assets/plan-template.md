---
objective: "{{What must be true when done. One sentence.}}"
status: pending
---

<!-- Replace every `{{...}}` with its content, or omit the section, and delete every comment; never add, rename, or reorder one. -->

# Plan: {{title}}

Source: {{file, ticket, or text}}

## Phases

<!-- Depends on lists the earlier phase numbers whose output this phase needs, or `none`. -->

| #   | Phase        | File                         | Depends on |
| --- | ------------ | ---------------------------- | ---------- |
| 1   | {{phase-name}} | [`phase-1.md`](./phase-1.md) | none |
| 2   | {{phase-name}} | [`phase-2.md`](./phase-2.md) | {{earlier phase numbers, or `none`}} |

## Impact

<!-- Documentation always; runtime and architecture when the findings say they apply. One idea per row. -->

| Category | Verdict and evidence | Handled in |
| -------- | -------------------- | ---------- |
| {{runtime, architecture, documentation}} | {{verdict and its evidence, or `none`}} | {{phase, or `none`}} |

## Regression

<!-- Existing behaviours that could break, one row each, or a single `none` row; never the intended changes. -->

| Existing behaviour that could break | Guarded in |
| ----------------------------------- | ---------- |
| {{behaviour, or `none`}} | {{phase, or `none`}} |

## External sources

<!-- Omit if none. -->

| URL   | What it settled   |
| ----- | ----------------- |
| {{url}} | {{what it settled}} |

## Rules

<!-- The project's own rules governing this feature, one per row. Omit if none. -->

| Rule   | Why it applies |
| ------ | -------------- |
| {{rule}} | {{why}} |

## Decisions

<!-- Architecture-magnitude only, one you'd regret reversing, one per row. Omit if none qualify. -->

| Decision   | Why   |
| ---------- | ----- |
| {{decision}} | {{why}} |
