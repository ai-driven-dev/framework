# AIDD kit for Claude Code

A Docker Sandbox mixin kit that installs the [AI-Driven Dev (AIDD)](https://github.com/ai-driven-dev/framework) framework into a `claude-code` sandbox: its marketplace plus `aidd-context`, `aidd-refine`, `aidd-dev`, `aidd-vcs`, `aidd-pm`, `aidd-orchestrator` and `aidd-ui`.

## Install

On an existing sandbox:

```bash
sbx kit add <sandbox> ghcr.io/ai-driven-dev/aidd-sbx-claude:<version>
```

On a new one:

```bash
sbx run claude-code --kit ghcr.io/ai-driven-dev/aidd-sbx-claude:<version>
```

Against this checkout, before it is published:

```bash
sbx run claude-code --kit ./kits/aidd-sbx-claude
```

## Scope

- Claude Code only: `setup.install` checks for the `claude` CLI and exits if it is absent.
- `aidd-ui` is installed although it is beta and off the recommended path.
- `aidd-telemetry` is opt-in by design and `aidd-qa` needs `ffmpeg`, `ffprobe` and a Playwright browser the sandbox lacks: neither is installed. Add one with `claude plugin install <name>@aidd-framework`.
- A mixin kit, not a full sandbox template: it extends an existing `claude-code` agent image, it does not build or replace one.
