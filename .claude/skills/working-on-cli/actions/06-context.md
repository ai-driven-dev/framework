# 06 - Create, split or move a context

## Process

1. **Load.** Read [architecture.md](../references/architecture.md) and the `references/contexts/<ctx>.md` of each context involved.
2. **Reason.** Say the reason to change in one sentence. If it needs "and", it is two contexts.
3. **Freeze.** Characterization tests first; move before rename, rename before any logic change.
4. **Create.** Create `src/contexts/<ctx>/` with `glossary.md` and the folders of `architecture.md`, Context shape, and `tests/contexts/<ctx>/` mirroring it plus `testing/` and `ports/`.
5. **Edges.** Prefer a narrow port in the consumer's `ports/` over a new edge. A new context joins `HELD_BY_BIOME` in `tests/architecture/allowed-edges.ts`.
6. **Register.** Give the context a scope in `mutation-scopes.json` and its `test:mutation:<ctx>` script in `package.json`, and draw it in [codebase-map.md](../../../../aidd_docs/memory/internal/cli/codebase-map.md).
7. **Document.** Add `references/contexts/<ctx>.md` to this skill from the shape of the others, and `aidd_docs/memory/internal/cli/<ctx>.md` when the context needs a reader's map.
8. **Prove.** Plant a tree violating each new rule, the absent case included, then run the [challenge pass](../references/test/test-challenge-pass.md).
