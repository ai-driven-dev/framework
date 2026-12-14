# 03 - Verify the orchestration

## Input

The written orchestration skill and its flow contract.

## Process

1. Run the skill validation of `aidd-context:04-skill-generate` when installed.
   - Structural finding: go to step 5.
2. Run `node <this skill's folder>/scripts/validate-flow.cjs <flow folder>`.
   - Structural finding: go to step 5.
3. Compare each phase and completion outcome with the defined contract.
   - Revision: compare decisions, handoffs, side effects and failure paths with the source.
   - Scope decision needed: go to step 5.
4. Report which validators ran, and stop.
5. Read [write](02-write.md) for a finding or [define](01-define.md) for a scope decision.

## Output

A validated structure.

## Rules

- Report common conformance as unverified when its validator is unavailable.
- End a verification loop that repeats the same finding without a change that could resolve it.
