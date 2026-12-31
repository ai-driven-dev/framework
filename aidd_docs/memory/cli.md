---
description: the project's own commands, flags, exit codes, installation
---

# CLI

## Commands

| Command | Does |
| --- | --- |
| `setup` | installs the framework and plugins for the named tools |
| `doctor`, `sync`, `clean` | report drift, repair it, remove what was installed |
| `framework` | the framework's rules and recipes on installed tools |
| `plugin`, `marketplace` | the plugin and marketplace lifecycle |
| `auth` | the one GitHub token |
| `telemetry` | local token measurement |
| `translate <source>` | a source into a target-native plugin tree |
| `update` | replaces the installed CLI |

## Interface

- `--scope project|user` picks where a plugin or marketplace lives; `--global` runs `setup`, `doctor`, `sync` and `clean` machine-wide.
- Exit `0` when the command did what was asked, else `1`; a conflict or a skip is a warning, never an error.
- `AIDD_TOKEN` hands a token for one run; `AIDD_USER_CONFIG_DIR` moves aidd's machine state, `AIDD_TELEMETRY_DIR` only the measurement stores.
- `AIDD_SKIP_UPDATE_CHECK=1` and `AIDD_SKIP_MARKETPLACE_REFRESH=1` skip those network reads; `AIDD_VERBOSE=true` acts as `--verbose`.

## Distribution

- npm `@ai-driven-dev/cli`, bin `aidd`, entry `cli/src/cli.ts`.
