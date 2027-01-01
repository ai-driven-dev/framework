# Ecosystem signals

`ecosystem.md` is always a Mermaid graph, built from the scan, not from the template's example.

## Entries

| Found | Entry |
| --- | --- |
| The VCS platform | always, even with no remote, so the graph is never empty |
| A tool holding state or working outside the repo past a single CI run | yes |
| A platform that is also the tracker | one per role |
| A build step | no |
| A service the project builds | no |
| An [AI host](tools.md) | no |

An entry's middle-dot part names the memory file holding its details.

## Evidence

| For | Evidence |
| --- | --- |
| Any entry | service config, a repo integration, a badge, else the user's word |
| An `Agent` edge | the same, or on the machine: a signed-in CLI, a declared MCP server, a credential variable's name, an installed plugin's source repository |

## Actors

| Actor | Is |
| --- | --- |
| `Human` | a person |
| `Agent` | an AI assistant |
| `App` | the running code |

## Access modes

| Mode | Is |
| --- | --- |
| `mcp` | an MCP server |
| `cli` | a terminal command |
| `http` | a direct API call |
| `web` | a browser interface only |

## Edges

| Edge | Keep |
| --- | --- |
| `Agent` or `App` to a tool | yes |
| `Human` to a tool by `web` | no |
| `Human` where no agent can follow | yes, labelled `human only` |
| Tool to tool: CI config, webhook, or an integration naming both | yes, labelled with the trigger the repo proves |
| A tool nobody drives | its hand-off alone |
