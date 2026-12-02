# CLI Codebase Map

`cli/tests/architecture/docs-do-not-lie.arch.test.ts` holds this tree, two levels deep, to `cli/src/` in both directions.

```txt
src/
├── composition/    # container.ts and the shared wiring
│   ├── contexts/    # one wiring module per context, called by container.ts
│   ├── orchestration/    # the wiring of each scenario
│   └── tool-profiles/    # one profile per tool; the registration list sits beside it
├── contexts/    # the bounded contexts
│   ├── auth/
│   ├── distribution/
│   ├── host-registration/
│   ├── installation/
│   ├── machine-claims/
│   ├── recipes/
│   ├── telemetry/
│   ├── tools/
│   ├── translate/
│   └── update/
├── orchestration/    # one folder per scenario
│   ├── agent-models/
│   ├── clean/
│   ├── doctor/
│   ├── marketplace/
│   ├── menu/
│   ├── plugin/
│   ├── ports/    # the Prompter port, implemented by presentation
│   ├── setup/
│   ├── sync/
│   └── telemetry/
├── presentation/    # everything that talks to a human
│   ├── controllers/
│   ├── errors/
│   ├── hooks/
│   ├── menu/
│   ├── presenters/
│   └── terminal/
└── shared/    # what two or more contexts need
    ├── domain/    # the vocabulary
    ├── infrastructure/    # adapters of the shared ports, wired by composition only
    └── ports/    # technology ports two or more contexts need
```

## Where to add

| What | Where |
| --- | --- |
| a command | `presentation/controllers/`; its logic in the context owning the concept |
| a tool | one profile in `composition/tool-profiles/` plus its line in `tool-profiles/index.ts` |
| a port used by one context | its `ports/`, adapter in its `infrastructure/` |
| a port used by two | `shared/ports/`, adapter in `shared/infrastructure/` |
| a context | its folders and test mirror, then every file listing contexts: `ALLOWED` and `HELD_BY_BIOME` in `cli/tests/architecture/allowed-edges.ts`, `cli/mutation-scopes.json`, the coverage excludes in `cli/vitest.config.ts`, this tree |
