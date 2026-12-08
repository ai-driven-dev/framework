# 01 - Define the flow

## Input

An intended outcome or an existing flow.

## Process

1. Set the entry, completion evidence, allowed effects and skills folders.
   - Project flow: the skills folder of each AI tool the project uses.
2. Match the outcome against the skills and agents the host lists.
   - One capability already covers a new request: return its invocation and stop.
3. Choose each step and group the steps into phases per [flow-authoring.md](../references/flow-authoring.md).
4. Present the contract per [contract-template.md](../assets/contract-template.md), then end the turn and wait for the user's own answer.
   - A decision blocks the contract: ask only that decision instead, then end the turn.
5. Read [write](02-write.md) once the contract is confirmed.

## Output

The confirmed flow contract with the reason for each agent call, and the target folder.
