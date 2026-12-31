# 03 - Wire

Wire the memory into the tools the person picks.

## Input

The bank in `aidd_docs/memory/`, and the picked tools.

## Process

1. Stop unless `aidd_docs/memory/` holds a `.md`.
2. From the project root, run `wire` of [project-memory.cjs](../scripts/project-memory.cjs), naming the picked [tools](../references/tools.md).
3. Reply in a few lines: the files written, the lines replaced or removed, the tools wired, and each config the script could not edit with the line to add.

## Output

Each picked tool's context file, carrying the marker pair, and the config of a tool that loads the memory through it.

## Rules

- Write nothing between the markers: the blocks update themselves at session start and at turn end, so never report a block line as stale or missing.
