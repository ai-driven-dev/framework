---
description: token usage tracking
---

# Telemetry

Stores sit under `AIDD_TELEMETRY_DIR`, else the user config dir's `telemetry/`: the ledger by UTC day, read offsets, seen roots, consent intervals and task bindings. Each is created private, and `ledger/` and `bindings/` each take a lock.

## Adding a tool

| Edit | Where |
| --- | --- |
| its line format (`decode`) | `cli/src/contexts/telemetry/infrastructure/sources/<tool>/` |
| its transcript source | `cli/src/contexts/telemetry/infrastructure/sources/transcript-files.ts` |
| one reader in the ingest list | `cli/src/composition/contexts/telemetry.ts` |
| its name | `USAGE_TOOLS` in `cli/src/contexts/telemetry/contract/usage-record.ts` |
| its home, relocated per sandbox | `cli/tests/shared/testing/cli-sandbox.builder.ts`, `cli/tests/contexts/telemetry/testing/telemetry-sandbox.builder.ts`, `scripts/check-claude-tokens-end-to-end.cjs`, `scripts/probe-identifier-join.cjs` |

## Data flow

```mermaid
flowchart LR
    Files[("each tool's session files")] -->|read from the saved offset| Reader["read: one reader per tool"]
    Reader --> Resolver["resolve: cwd to repository and consent"]
    Resolver -->|upsert, one record per call| Ledger[("ledger/")]
    Resolver -->|measured, not storable, by hash| Left[("ledger/left-out.txt")]
    Left --> Report
    Task["telemetry task"] -->|write| Bindings
    Ledger --> Report["report: attribute, filter, split by one axis"]
    Bindings --> Report
    Report --> Out["text or the version 2 envelope"]
```

- Hooks and CLI meet only in files, pinned for both by `scripts/__tests__/fixtures/telemetry-bindings/`.
- Another tool's calls are attributed by branch; `telemetry task` binds the session `CLAUDE_CODE_SESSION_ID` names, and a Codex started inside Claude Code binds the inherited parent session.
