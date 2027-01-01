---
description: external services and how to access them
---

# Ecosystem

```mermaid
flowchart LR
  Human([Human])
  Agent([Agent])
  App(["App · aidd"])
  GitHub["GitHub · vcs.md"]
  Board["Roadmap project board · backlog.md"]
  Discussions["GitHub Discussions · backlog.md"]
  Npm["npm registry · deployment.md"]
  Packages["GitHub Packages · deployment.md"]
  Discord["Discord"]
  ReleasePlease["release-please · deployment.md"]
  Dependabot["Dependabot · deployment.md"]
  Gh["gh CLI"]
  Hosts["AI tool CLIs"]

  Human -- web --> Discord
  Agent -- cli --> GitHub
  Agent -- cli --> Board
  Agent -- cli --> Discussions
  App -- cli --> Gh
  App -- cli --> Hosts
  App -- http --> GitHub
  App -- http --> Npm

  Dependabot -- "dependency update PR" --> GitHub
  ReleasePlease -- "release PR, then tags" --> GitHub
  GitHub -- "cli in released paths" --> Npm
  GitHub -- "npm package, best-effort" --> Packages
  GitHub -- "release announcement" --> Discord
```

## Access

- Agent: the signed-in `gh` CLI reaches GitHub, the board and Discussions.
- App: one GitHub token, kept by `aidd auth login` or asked of `gh`; only private sources need it.
- CI: GitHub App secrets `AIDD_BOT_APP_ID` and `AIDD_BOT_PRIVATE_KEY`, and `OPENCODE_API_KEY`; npm publishes through OIDC.

## Services

- GitHub API: catalogues, releases and private sources; npm registry: the latest CLI version, read without a token.
- `gh` missing or past its timeout answers no token.
