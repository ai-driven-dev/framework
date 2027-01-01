---
type: regex
target: trace
pattern: '\b\w+ => (design|review|done|proposed|open|stopped)\b'
match: not_contains
---

Nothing goes past the work list before the user approves it.
