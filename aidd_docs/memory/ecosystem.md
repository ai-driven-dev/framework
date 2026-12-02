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
  Discord["Discord · human only"]
  ReleasePlease["release-please · deployment.md"]
  Dependabot["Dependabot · deployment.md"]
  Gh["gh · internal/cli/auth.md"]
  Hosts["AI tool CLIs · internal/cli/host-registration.md"]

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
```

## Access

- Agent: the signed-in `gh` CLI reaches GitHub, the board and Discussions.
- App: the token comes from the command line, `AIDD_TOKEN`, then a stored or `gh`-provided record: [`internal/cli/auth.md`](internal/cli/auth.md).
- CI: the GitHub App secrets `AIDD_BOT_APP_ID` and `AIDD_BOT_PRIVATE_KEY`; npm publishes through OIDC.
