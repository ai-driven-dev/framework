# tools

What a tool declares: where its files land, how it takes plugins, what its plugin CLI says, what `aidd translate` builds for it. Procedure: [01-tool.md](../../actions/01-tool.md).

## Rules

- A profile is data; a missing section is a missing declaration.

## Exceptions

- The host adapters' `EVENTS` tables (`assets/hooks-runtime/host-*.cjs`) copy the event fact: the adapters are plain Node and import nothing from the CLI; `profile-file-conformance.contract.ts` holds each event they relay to one the descriptor declares.
- Per-tool `*.model.ts` files stay beside their profile, never merged into profile data.
