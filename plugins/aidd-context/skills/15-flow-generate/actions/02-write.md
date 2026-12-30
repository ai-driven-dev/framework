# 02 - Write the orchestration

## Input

The defined flow contract and target folder, or a structural finding to repair.

## Process

1. Verify that the target is writable inside the workspace.
   - Unavailable target: report the blocker and stop.
2. Run `node <this skill's folder>/scripts/scaffold-flow.cjs - <skills folder>/<name>` once per skills folder of the contract, with the confirmed contract on stdin as [flow-plan.md](../assets/flow-plan.md).
   - Refused plan: fix the plan field or route behind each named field or graph row, and rerun.
   - Finding or revision of an existing flow: edit the named files instead.
3. Fill `{{steps}}` and `{{edges}}` in each phase action per [mermaid-format.md](../references/mermaid-format.md), and fill or delete its Rules.
   - Agent call: its label holds what the run fills into [brief.md](../assets/brief.md), the skill to run, its input and its report.
4. Read [verify](03-verify.md).

## Output

The flow skill and its phase actions.

## Rules

- Write the target skill only.
