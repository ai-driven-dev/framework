# Host registration

What a host (Claude Code, Codex, Copilot, Kimi) says it registered, and the calls that change it. Language: `cli/src/contexts/host-registration/glossary.md`; record rules: the `working-on-cli` skill's [`references/contexts/host-registration.md`](../../../../.claude/skills/working-on-cli/references/contexts/host-registration.md).

## Ports

| Port | Answers |
| --- | --- |
| `HostPluginRegistry` | which `<plugin>@<marketplace>` refs the host holds, and which are enabled |
| `HostMarketplaceRegistry` | which marketplaces the host knows, by name and source |
| `HostMarketplaceSources` | what the host's CLI says each marketplace points at |
| `HostActions` | register, enable, update and remove through the host's CLI |
| `HostPluginServer` | install, list and remove plugins through a server the host's CLI starts for one piece of work |

- Only the composition root imports `infrastructure/`; it is also the one reader of `tools`' declarations.
- A tool never names itself here: its declared layout selects a reader from a `satisfies Record<Layout, ...>` table, so a new tool on an existing layout touches nothing.
- A reading is the refs or the reason there are none; `answeredRegistry` keeps an unknown from reading as zero.
- A host with no plugin verbs declares a `pluginServer`; selection is by that declaration, never by tool id. The server token is read from its startup banner and never stored or logged.
- A host keeps an installed copy through a catalogue move: `RegisterPluginWithHost` updates each owned one with the declared `updateVerb`, and doctor reports the rest as `plugin-differs`.
- Each port has one contract suite in `cli/tests/contexts/host-registration/testing/`, run on its fake and its real adapter.
