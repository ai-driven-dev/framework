# 02 - Write the orchestration

## Input

The defined flow contract and target folder, or a structural finding to repair.

## Process

1. Verify that the target is writable inside the workspace.
   - Unavailable target: report the blocker and stop.
2. Run `node <this skill's folder>/scripts/scaffold-flow.cjs - <skills folder>/<name>` once per skills folder of the contract, with the confirmed contract as plan JSON on stdin: `{name, description, request, phases: [{slug, title, input, routes: {outcome: next}}], ends: [{id, label}], rules?, taskFolder?}`.
   - Refused plan: fix the plan field or route behind each named field or graph row, and rerun.
   - Finding or revision of an existing flow: edit the named files instead.
3. Fill `{{box id}}`, `{{box title}}`, `{{steps}}`, `{{edges}}` and `{{step classes}}` in each phase action, adding a box per stage per [mermaid-format.md](../references/mermaid-format.md), and fill or delete its Rules.
4. Write the mode reference if required by [flow-authoring.md](../references/flow-authoring.md).
5. Read [verify](03-verify.md).

## Output

The flow skill and its phase actions.

## Rules

- Write the target skill only.
