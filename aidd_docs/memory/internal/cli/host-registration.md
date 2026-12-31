---
description: how plugins are registered in each AI tool
---

# Host registration

The hosts it drives: Claude Code, Codex, Copilot and Kimi. aidd records only what it asked a host to register: the binary, marketplaces and `<plugin>@<catalogue>` refs.

## Ports

| Port | Answers |
| --- | --- |
| `HostPluginRegistry` | which `<plugin>@<marketplace>` refs the host holds, and which are enabled |
| `HostMarketplaceRegistry` | which marketplaces the host knows, by name and source |
| `HostMarketplaceSources` | what the host's CLI says each marketplace points at |
| `HostActions` | register, enable, update and remove through the host's CLI |
| `HostPluginServer` | install, list and remove plugins through a server the host's CLI starts for one piece of work |

- A reading is the refs or the reason there are none; `answeredRegistry` keeps an unknown from reading as zero.
- A host with no plugin verbs declares a `pluginServer`. The server token is read from its startup banner and never stored or logged.
- A host keeps an installed copy through a catalogue move: `RegisterPluginWithHost` updates each owned one with the declared `updateVerb`, and doctor reports the rest as `plugin-differs`.
- `VerifyCatalogInstall` proves an install from a Git catalog in a throwaway profile (`IsolatedHostProfiles`) that holds the host's whole state; only an allow-list of the machine's variables reaches it.
