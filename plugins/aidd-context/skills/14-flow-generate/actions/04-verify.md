# 04 - Verify the orchestration

## Input

The written orchestration skill and its flow contract.

## Process

1. Run `validate-skill.cjs` from `aidd-context:04-skill-generate` when its script path is available.
   - Structural finding: go to step 6.
2. Run `node <generator-folder>/scripts/validate-flow.cjs <flow-folder>`.
   - Structural finding: go to step 6.
3. List each written file's breaches of `references/skill-authoring.md` of `aidd-context:04-skill-generate` and of [flow-authoring.md](../references/flow-authoring.md), fix each, and repeat until the list is empty.
4. Compare each phase and completion outcome with the defined contract.
   - Revision: compare decisions, handoffs, side effects and failure paths with the source.
   - Scope decision needed: go to step 6.
5. Report which validators ran and propose a trial per [runtime-validation.md](../references/runtime-validation.md).
6. Read [write](03-write.md) for a finding or [decide](02-decide.md) for a scope decision.

## Output

A validated structure and a trial scenario with its execution status.

## Rules

- Mark execution unverified where no trial observed the required evidence.
- Report common conformance as unverified when its validator is unavailable.
- End a verification loop that repeats the same finding without a change that could resolve it.
