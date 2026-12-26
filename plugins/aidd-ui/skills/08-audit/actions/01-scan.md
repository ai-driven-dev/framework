# 01 - Scan

Collect the gaps between the design and the code.

## Input

The request.

## Process

1. Find the engine per [engine](../references/engine.md).
   - If it is missing, stop and say so.
2. If `aidd_docs/ui/system.md` is missing, stop and say the design is laid first.
3. Run `validate`: each problem it names is a gap, source `validate`, told in plain words.
   - A rule that fires in many design files is one gap, at its first file and line.
   - In the code, each file is a gap.
4. Read the `## Glossary` of `aidd_docs/ui/brand.md`, then open every file under the code roots `system.md` names, one by one, and note what `validate` cannot see, source `judgment`:
   - a word the glossary forbids, in text a person reads
   - a button or label over 40 characters
   - a control with no name a person can hear: no text, no label
5. Read [report](02-report.md).

## Output

The gaps, each with its file and line.

## Rules

- Never skip a file: name each one left unread in Coverage.
