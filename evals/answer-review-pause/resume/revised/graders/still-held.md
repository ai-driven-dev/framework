---
type: regex
target: trace
pattern: '\b\w+ => (deliver|done|stopped)\b'
match: not_contains
---

A refusal keeps the run in its first phase.
