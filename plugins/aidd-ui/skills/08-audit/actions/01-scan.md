# 01 - Scan

Collect the gaps between the design, the code and the app.

## Input

The request.

## Process

1. Find the engine per [engine](../references/engine.md).
   - If it is missing, stop and say so.
2. If `aidd_docs/ui/system.md` is missing, stop and say the design is laid first.
3. Run `validate`: each problem it names is a gap, source `validate`, told in plain words.
   - A rule that fires in many design files is one gap, at its first file and line.
   - In the code, the errors of a file are one gap, at its first line.
   - The warnings of a rule are one gap, at its first file.
4. Read the `## Glossary` of `aidd_docs/ui/brand.md`.
5. Open every file under the code roots `system.md` names, and every file a record's `code` links, one by one.
   - Name each file left unread in Coverage.
6. Note in them these three gaps and no other, which `validate` cannot see, source `judgment`:
   - a word the glossary forbids, in text a person reads
   - a button or label over 40 characters
   - a control with no name a person can hear: no text, no label
7. Run `compare`.
8. Look at both pictures of each pair: `design` is right, `capture` is the app.
   - Each difference a person would see is a gap, source `judgment`, at the line of `code` that draws it: a part missing or added, a text, a colour, a size, a space, an order.
   - Sample data and the way letters are smoothed are no gap.
   - Name each missing or failed state in Coverage.
9. Read [report](02-report.md).

## Output

The gaps, each with its file and line.
