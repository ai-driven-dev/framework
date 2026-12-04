# 01 - Define the flow

## Input

An intended outcome or an existing flow.

## Process

1. Set the entry, completion evidence and allowed effects.
2. List the installed skills and agents that fit the outcome with `/aidd-context:11-explore`, when available.
   - One capability already covers a new request: return its invocation and stop.
3. Choose each step and group the steps into phases per [flow-authoring.md](../references/flow-authoring.md).
4. Read [decide](02-decide.md) if a decision blocks the contract or [write](03-write.md) when it is ready.

## Output

The flow contract and target folder.
