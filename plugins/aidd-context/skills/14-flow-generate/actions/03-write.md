# 03 - Write the orchestration

## Input

The defined flow contract and target folder, or a structural finding to repair.

## Process

1. Verify that the target is writable inside the workspace.
   - Unavailable target: report the blocker and stop.
2. Fill [flow-template.md](../assets/flow-template.md) per [mermaid-format.md](../references/mermaid-format.md).
3. Fill [phase-template.md](../assets/phase-template.md) once per phase.
4. Write the mode reference if required by [flow-authoring.md](../references/flow-authoring.md).
5. Copy [flow-state.cjs](../scripts/flow-state.cjs) and [flow-graph.cjs](../scripts/custom/flow-graph.cjs) into the target's `scripts/` and `scripts/custom/`.
6. Read [verify](04-verify.md).

## Output

The orchestration skill and its phase protocols.

## Rules

- Write the target skill only.
