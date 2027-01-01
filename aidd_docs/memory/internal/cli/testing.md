---
description: CLI tests
---

# CLI Testing

## Projects

- `tooling` tests the test tooling itself: the mutation runner, the throwaway profile, Windows realpath; the CI `windows` job runs it.
- `unit-windows` reruns the `unit` files under Windows path rules, through `cli/tests/setup/windows-emulation.ts`; Windows itself does not register it.
- Unit and integration tests prove output shape; only `pnpm smoke` proves a tool consumes it.
- `test:host-contract` replays the host contract suites against the latest real `claude`, `codex` and `copilot`, weekly or by hand, and opens an issue per host on a mismatch.

## Commands

Run from `cli/`. `pnpm test` runs every project but `tooling` and never builds; e2e and golden build once into `.e2e-build/`. `pnpm golden:update [name]` rewrites stored goldens and refuses CI. `pnpm smoke` runs the built binary over every leaf command.

## Fixtures and sandbox

- `cli/tests/fixtures/` is read-only: mutate a copy.
- A sandboxed run relocates `HOME` and the tools' config homes and narrows `PATH`.
- Never run `setup`, `marketplace add` or `plugin install` at the repository root: it tracks `.codex/`, `.agents/` and `.claude/`.
