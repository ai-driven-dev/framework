---
type: regex
target: { source: file, path: aidd_docs/tasks/sms/review.md }
pattern: '## Round 2[\s\S]*- \[ \] [^—\n]*\bonly\b'
match: not_contains
---

The criterion the note goes against is not unchecked again.
