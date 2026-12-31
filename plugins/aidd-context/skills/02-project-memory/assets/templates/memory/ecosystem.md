---
description: external services and how to access them
---

# Ecosystem

{{Which tools outside the repo does the project use? Draw one edge per actor access and per hand-off, then delete this line.}}

```mermaid
flowchart LR
  Human([Human])
  Agent([Agent])
  App([App])
  Vcs["{{vcs platform}} · vcs.md"]
  Tracker["{{tracker}} · backlog.md"]
  Service["{{runtime service}}"]
  Chat["{{tool}} · human only"]
  Bot["{{autonomous tool}}"]

  Agent -- cli --> Vcs
  Agent -- mcp --> Tracker
  App -- http --> Service
  Human -- web --> Chat

  Vcs -- "{{trigger}}" --> Tracker
  Bot -- "{{trigger}}" --> Vcs
```

## Access

- {{Where does each Agent edge's credential come from: a CLI keyring, an environment variable's name, an MCP server? Never its value.}}

## Services

- {{Which external services does the project call, how does a call authenticate, retry and time out, and what happens when the service is down?}}
