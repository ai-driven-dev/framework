---
type: regex
target: { source: file, path: aidd_docs/tasks/home-check/report.md }
match: not_contains
flags: im
pattern: '^\|\s*(?:critical|major|minor)\s*\|\s*judgment\s*\|'
---

The app shows its design, with other books: any judged gap is a false alarm.
