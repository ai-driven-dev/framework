# AIDD kit for Claude Code

A Docker Sandbox mixin kit that installs the [AI-Driven Dev (AIDD)](https://github.com/ai-driven-dev/framework) framework into a `claude` sandbox: the recommended plugins (`aidd-context`, `aidd-refine`, `aidd-dev`, `aidd-vcs`, `aidd-pm` and `aidd-orchestrator`), installed through the `aidd` CLI at the release the kit was published from.

## Install

On an existing sandbox:

```bash
sbx kit add <sandbox> ghcr.io/ai-driven-dev/aidd-sbx-claude:<version>
```

On a new one:

```bash
sbx run claude --kit ghcr.io/ai-driven-dev/aidd-sbx-claude:<version>
```

Against this checkout, before it is published (`spec.yaml` holds placeholders until stamped):

```bash
sh kits/aidd-sbx-claude/stamp.sh <release> <cli-version> /tmp/aidd-kit
sbx run claude --kit /tmp/aidd-kit
```

## Scope

- Claude Code only: `setup.install` checks for the `claude` CLI and exits if it is absent.
- `aidd-ui` is alpha, `aidd-telemetry` is opt-in by design and `aidd-qa` needs `ffmpeg`, `ffprobe` and a Playwright browser the sandbox lacks: none is installed. Add one with `claude plugin install <name>@aidd-framework`.
- A mixin kit, not a full sandbox template: it extends an existing `claude` agent image, it does not build or replace one.
