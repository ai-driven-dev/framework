# 03 - Verify the orchestration

## Input

The written orchestration skill and its flow contract.

## Process

1. Run the skill validation of `aidd-context:04-skill-generate` when installed.
   - Structural finding: go to step 6.
2. Run `node <this skill's folder>/scripts/validate-flow.cjs <flow folder>`.
   - Structural finding: go to step 6.
3. List each written file's breaches of [flow-authoring.md](../references/flow-authoring.md).
   - Any breach: go to step 6.
4. Compare each phase and completion outcome with the defined contract.
   - Revision: compare decisions, handoffs, side effects and failure paths with the source.
   - Scope decision needed: go to step 6.
5. Report which validators ran, propose a trial per [runtime-validation.md](../references/runtime-validation.md), then stop.
6. Read [write](02-write.md) for a finding or [define](01-define.md) for a scope decision.

## Output

A validated structure and a trial scenario with its execution status.

## Rules

- Mark execution unverified where no trial observed the required evidence.
- Report common conformance as unverified when its validator is unavailable.
- End a verification loop that repeats the same finding without a change that could resolve it.
