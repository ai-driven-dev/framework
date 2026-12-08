# 03 - Write the orchestration

## Input

The defined flow contract and target folder, or a structural finding to repair.

## Process

1. Verify that the target is writable inside the workspace.
   - Unavailable target: report the blocker and stop.
2. Run `node <generator-folder>/scripts/scaffold-flow.cjs - <target>` once per target, with the confirmed contract as plan JSON on stdin: `{name, description, request, phases: [{slug, title, input, routes: {outcome: next}}], ends: [{id, label}], rules?}`.
   - Refused plan: fix the named fields and rerun.
   - Finding or revision of an existing flow: edit the named files instead.
3. Fill `{{steps}}` and `{{edges}}` in each phase action per [mermaid-format.md](../references/mermaid-format.md), and fill or delete its Rules.
4. Write the mode reference if required by [flow-authoring.md](../references/flow-authoring.md).
5. Read [verify](04-verify.md).

## Output

The flow skill and its phase actions.

## Rules

- Write the target skill only.
