# Codebase Map

CLI tree and where to add code: [`internal/cli/codebase-map.md`](internal/cli/codebase-map.md).

## Entry points

| Entry | Path |
| --- | --- |
| Memory block of `CLAUDE.md` and `AGENTS.md` | rewritten from the bank by `plugins/aidd-context/hooks/memory.cjs` on `SessionStart` and `Stop`; edit the bank, never the block |
