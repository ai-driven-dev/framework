# machine-claims

Which projects still need what lives at machine scope (shared framework source, user plugins, native plugin refs), and when a destructive step on that state is safe.

## Ports

- `Lock`'s real adapter, `infrastructure/lock.ts`, is the machine-wide lock beside the user manifest; it is not re-entrant.

## Never

- Delete a path before the proof that it sits strictly inside the owning directory.
- Block `setup`, `sync` or `clean` on a registry this CLI cannot read: the references file helps, it is not an authority.

## Exceptions

- Orchestration reads `machine-claims` beyond its `contract/`; closes when each flow moves into orchestration behind a claims port.
