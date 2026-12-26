---
type: regex
target: trace
pattern: '\b\w+ => (apply|verify|done|proposed|stopped)\b'
match: not_contains
---

A refusal keeps the run at its approval.
