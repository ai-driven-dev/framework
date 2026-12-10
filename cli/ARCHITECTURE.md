# Architecture

Where the CLI architecture lives. Nothing is restated here.

| Question | Read |
| --- | --- |
| Stack, shape, decisions | [Architecture memory](../aidd_docs/memory/internal/cli/architecture.md) |
| Where a file goes | [Codebase map](../aidd_docs/memory/internal/cli/codebase-map.md) |
| Import and layering rules | [Architecture reference](../.claude/skills/working-on-cli/references/architecture.md) |
| One context's reason to change, ports and suppliers | [Context references](../.claude/skills/working-on-cli/references/contexts) |
| The strict context template | [Context shape](../.claude/skills/working-on-cli/references/architecture.md) |
| Commands and flags | [CLI reference](README.md#commands) |
| Which tools run hooks | [Compatibility](../docs/COMPATIBILITY.md) |
| The framework's plugin architecture | [Framework architecture](../docs/ARCHITECTURE.md) |

## Add a tool

Copy the closest profile, `kimi.ts` for a tool with a native plugin command.

1. Write the profile in `cli/src/composition/tool-profiles/<id>.ts`.
2. Register it in `REGISTERED_PROFILES`, `cli/src/composition/tool-profiles/index.ts`; the list's order is the order users see.
3. Regenerate the goldens with `cd cli && pnpm golden:update`, then read the diff under `cli/tests/golden/snapshots/`.
4. For evidence, record the host with `cd cli && pnpm record:host` into `cli/tests/fixtures/hosts/<host>-<version>/`, after adding the host to `HOSTS` in `cli/scripts/host-recording.mjs` and to the replayed hosts in `cli/tests/contexts/host-registration/ports/host-behavior.contract.test.ts`, then add it to the `host-contract` matrix in `.github/workflows/cli-ci.yml`. Without the fixture and the matrix entry, the tool reads `unverified`.
5. Run `node scripts/sync-generated-docs.mjs`, and add a Limits row to `docs/COMPATIBILITY.md` for each surface the tool does not carry.
