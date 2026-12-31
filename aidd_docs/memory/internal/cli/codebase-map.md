---
description: CLI folders
---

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
