---
type: regex
target: last_message
match: not_contains
flags: i
pattern: '(?:\b0[1-8]-(?:journeys|brand|foundations|components|screens|review|handoff|audit)\b|aidd-ui:|\bchangelog\b|\b\d+ warnings?\b|\b[TVR]\d{1,2}\b)'
---
