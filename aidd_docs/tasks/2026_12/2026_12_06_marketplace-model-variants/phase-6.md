---
status: pending
---

# Instruction: Setup reads which catalog a host holds, from its URL and ref

> Not shipped: the fallback cut line applies, `--provider` stays on the local pinned build. Claude lists a Git registration as `{source:"git",url,ref}`, which nothing parses yet, and Codex's list carries no ref, so the pinned release cannot be proven from the host. Follow-up: a recorder run per host, then this phase.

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
| Happy path | parse the recorded rows | `{ sourceType: git, url, ref }` per host | system |
| Happy path | `channelOfRef("claude", "claude-models-v1.2.3")` | `models` | system |
| Edge case | ref `claude-v1.2.3`, `claude`, a foreign URL | default, default, foreign | system |
| Teardown | recorder exits | isolated homes removed; real homes unchanged | system |

## Tasks to do

### `1)` Record a Git registration's listing

> No parser for a shape never observed.

1. Add `marketplace-list-after-git-add` to the recorder for claude and codex; run `pnpm record:host` sandboxed; read the diff.

### `2)` Read URL and ref, name the channel

> Host-registration reads the source; distribution names the channel.

1. Red: parser unit over the recorded rows; `catalog-refs.unit` for `channelOfRef`.
2. Parse the Git row; add `channelOfRef(tool, ref)` beside `catalogChannel`.

## Test acceptance criteria

| Task | Acceptance criteria |
| --- | --- |
| 1 | The recorded fixture holds a Git row for both hosts; `host-behavior.contract` stays green |
| 2 | Mutation: read every non-local row as `null`, the parser test goes red; return `models` for any `<tool>-` ref, the default case goes red |
