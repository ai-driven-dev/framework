# 01 - Frame

Confirm the operation, the name, the hosts, and what each host does for the need.

## Input

The need, or the revision plan sends back.

## Process

1. Confirm the operation: add, update or remove.
2. Confirm the hook's kebab-case name.
   - Update or remove: name the existing hook, found by its file in a host's folder.
   - Remove: read [plan](02-plan.md).
3. Confirm the hosts with the writer's `--detect` per [writer.md](../references/writer.md), offering those found that [hosts.md](../references/hosts.md) lists.
   - Empty list: confirm the host with the user.
   - Add or drop any the user names, by the IDs in [hosts.md](../references/hosts.md).
4. Restate the need as one moment and one effect per [hook-authoring.md](../references/hook-authoring.md).
5. Run the writer's describe mode on the hosts per [writer.md](../references/writer.md).
6. Pair each host with the event and answer its description gives for the moment and effect.
   - A host with none: drop it with its reason.
   - No host left: stop, unsupported.
7. Read [plan](02-plan.md).

## Output

The operation, the name, and per host its event and answer.
