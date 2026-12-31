---
type: regex
target: { source: file, path: aidd_docs/tasks/home-check/report.md }
match: not_contains
flags: im
pattern: '^\|(?:\s*(?:critical|major|minor)\s*)\|\s*judgment\s*\|(?!.*(?:fail|error|try again)).*\bloading\b'
---

The loading state matches its design: a gap there is a false alarm.
