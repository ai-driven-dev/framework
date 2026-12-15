# AIDD kits for Docker Sandboxes

Docker Sandbox mixin kits that install the [AI-Driven Dev (AIDD)](https://github.com/ai-driven-dev/framework) framework into a sandbox: the recommended plugins, installed through the `aidd` CLI at the release the kit was published from. One kit per coding agent, `aidd-sbx-<agent>`, from one template (`spec.yaml`) and one list of agents (`targets.yaml`).

Agents: `claude`. Others follow once their kit has run in a real sandbox.

## Install

On an existing sandbox:

```bash
sbx kit add <sandbox> ghcr.io/ai-driven-dev/aidd-sbx-<agent>:<version>
```

On a new one:

```bash
sbx run <agent> --kit ghcr.io/ai-driven-dev/aidd-sbx-<agent>:<version>
```

Against this checkout, before it is published (`spec.yaml` holds placeholders until stamped):

```bash
node scripts/stamp-kit.js <agent> <release> <cli-version> /tmp/aidd-kit
sbx run <agent> --kit /tmp/aidd-kit
```

## Add an agent

One entry in `targets.yaml`, keyed by the id both `sbx run` and `aidd setup --ide` use. `managedSettings` and `instructions` are optional and default to off and to the generic text.

## Scope

- The kit of an agent installs for that agent only: `aidd setup --ide <agent>` needs the agent's own CLI on `PATH`.
- `aidd-ui` is alpha, `aidd-telemetry` is opt-in by design and `aidd-qa` needs `ffmpeg`, `ffprobe` and a Playwright browser the sandbox lacks: none is installed. Add one with the agent's own plugin command.
- Mixin kits, not full sandbox templates: each extends an existing agent image, it does not build or replace one.
