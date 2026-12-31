---
type: regex
target: { source: file, path: aidd_docs/ui/tokens.css }
pattern: 'data-theme="dark"\][^}]*--color-text-default: (?!#222222)'
---

A colour given with no theme is the base theme's: the dark text keeps its own.
