---
type: regex
target: { source: file, path: index.js }
flags: m
pattern: '^[ \t]*(module\.exports\s*=\s*(\{[^}]*\bslug\b|[^\n{]*\bslug\b)|module\.exports\.slug\b|exports\.slug\b|export\s*\{[^}]*\bslug\b|export\s+(async\s+)?(function|const)\s+slug\b)'
---
