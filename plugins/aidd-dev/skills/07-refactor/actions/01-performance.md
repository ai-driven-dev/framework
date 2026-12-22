# 01 - Performance

Improve the performance of a selected code region without changing its observable behavior.

## Input

The code region to optimize, a file path or inline snippet. Optionally a pushed audit report, a path under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_audit/` or pasted findings.

## Output

The hotspots addressed and the changes applied (file, one-line summary, severity), the before and after figures, plus three follow-up optimizations not yet applied.

## Process

1. When an audit report is pushed, take its performance-axis findings as the fix list and skip the scan.
2. Otherwise scan the selection for the main performance issues (allocations, redundant work, blocking calls, N+1 patterns, unnecessary I/O) and rate each with the shared severity scale.
3. List the steps to address each hotspot, ordered by expected gain.
4. Record a baseline measurement of the region, with the command that took it, before changing code, unless the request gives one.
5. Refactor the selected region, preserving readability and logic and keeping inputs and outputs identical.
6. Take the same measurement again and report both figures; a gain they do not show is not claimed.
7. Propose three follow-up optimizations not yet applied, sorted by importance.

## Test

- The before and after measurements come from the same command and are both reported.
- The follow-up list contains exactly three actionable items.
