# 01 - Define the flow

## Input

An intended outcome or an existing flow.

## Process

1. Set the entry, completion evidence, allowed effects and target folder.
   - Project flow: the root of each detected host per `references/tool-detect.md` and `references/tool-write.md` of `aidd-context:04-skill-generate`.
2. Match the outcome against the skills and agents the host lists.
   - One capability already covers a new request: return its invocation and stop.
3. Choose each step and group the steps into phases per [flow-authoring.md](../references/flow-authoring.md).
4. Present the contract with its target folders and each proposed step with its reason, then end the turn and wait for the user's own answer.
5. Read [decide](02-decide.md) if a decision blocks the contract or [write](03-write.md) once it is confirmed.

## Output

The confirmed flow contract with the reason for each agent call, and the target folder.
