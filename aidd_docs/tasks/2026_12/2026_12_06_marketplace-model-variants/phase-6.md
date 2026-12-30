---
status: done
---

# Instruction: Setup reads which catalog a host holds, from its URL and ref


## Architecture projection

```txt
.
├── cli/
│   ├── scripts/
│   │   └── record-host-fixtures.mjs ✏️
│   ├── src/
│   │   └── contexts/
│   │       ├── distribution/
│   │       │   └── domain/
│   │       │       └── publish/
│   │       │           └── catalog-refs.ts ✏️
│   │       └── host-registration/
│   │           └── infrastructure/
│   │               └── marketplace/
│   │                   └── marketplace-list-parsers.ts ✏️
│   └── tests/
│       └── fixtures/
│           └── hosts/
│               ├── claude-2.1.333/
│               │   └── observations.json ✏️
│               └── codex-0.172.0/
│                   └── observations.json ✏️
```

## Test Scope

| Scenario | Action | Observable outcome | Actor |
| --- | --- | --- | --- |
| Setup | recorder in isolated `HOME`, `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, local smart-HTTP git server | fixtures hold `marketplace list --json` after a Git add at a ref | system |
| Happy path | read the recorded registry files and list | `{ kind: git, source: url, ref }` per host, codex's ref from `$CODEX_HOME/config.toml` | system |
| Edge case | one URL at two refs, or at a ref and none read | not the same source | system |
| Teardown | recorder exits | isolated homes removed; real homes unchanged | system |

## Tasks to do

### `1)` Record a Git registration's listing

> No parser for a shape never observed.

1. Add `marketplace-list-after-git-add` to the recorder for claude and codex; run `pnpm record:host` sandboxed; read the diff.

### `2)` Read URL and ref

> Host-registration reads the source; setup compares the held URL and ref with the one it asks for, so no channel name is read back.

1. Red: readers over the recorded rows; `native-marketplace-source.unit` for the ref in a source's identity.
2. Read claude's registry Git source, codex's Git row, and codex's ref from its config.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | The recorded fixture holds a Git row for both hosts; `host-behavior.contract` stays green |
| 2 | Mutation: read a Git row as local, the codex reader test goes red; drop the ref from a source's identity, the comparison test goes red; wire codex without its config, the composition test goes red |
