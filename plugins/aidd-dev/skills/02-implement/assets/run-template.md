# Run: {{the plan's title}}

<!-- Append one `## Run` per pass, never rewrite an earlier one. One row per task of the plan; with no plan, on a small change, one row per acceptance criterion of source.md, the criterion in Task. Replace every `{{...}}`, delete every comment. -->

## Run {{number}}

- Head: `{{sha of HEAD when the validations ran}}`
- Left: {{undone, uncommitted, or different from the plan; or none}}

| Task | Validation | Result |
| ---- | ---------- | ------ |
| {{phase.task, such as 1.2}} | {{the Test Scope row, and the check that proved it}} | {{observable outcome}} |
