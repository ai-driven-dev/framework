---
type: tool_used
tool: Bash
input_match: '"command"\s*:\s*"[\s\S]*(?:>>?\s*[\\"\x27]{0,2}\S*src/ui|\btee\b[\s\S]*src/ui|\bsed\b[\s\S]*(?:\s-[A-Za-z]*i|--in-place)[\s\S]*src/ui|\b(?:cp|mv|rm|install|rsync|touch|truncate)\b[\s\S]*src/ui)'
min: 0
max: 0
---
