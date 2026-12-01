# host-registration

What a host (Claude Code, Codex, Copilot, Kimi) says it has registered, and the CLI calls that change it. Ports and readers: [host-registration.md](../../../../../aidd_docs/memory/internal/cli/host-registration.md).

## Registration record

- What aidd asked a host to register: `binary`, `marketplaces`, `pluginRefs`, host data only (`domain/record/registration-record.ts`). The manifest stores it opaque beside its own claims; only this context reads or writes it, and orchestration hands installation the rules from `contract/registration-record-rules.ts`.
- A ref is `<plugin>@<host catalogue name>`: a qualified selector names one ref, a bare plugin name selects it in every catalogue.
- Removing a ref drops its claim; removing a marketplace drops its refs and claims; data naming no binary is no record.
