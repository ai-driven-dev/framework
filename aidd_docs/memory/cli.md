# CLI

## Commands

| Command | Does |
| --- | --- |
| `setup` | installs the framework and plugins for the named tools |
| `doctor`, `sync`, `clean` | report drift, repair it, remove what was installed |
| `framework` | the framework on installed tools, its rules and recipes |
| `plugin`, `marketplace` | the plugin and marketplace lifecycle, per project or per machine |
| `auth` | the one GitHub token |
| `telemetry` | local token measurement |
| `translate <source>` | author side: a source into a target-native plugin tree |
| `update`, alias `upgrade` | replaces the installed CLI |

- Before editing under `cli/`, load the `working-on-cli` skill and follow the action for your change.

## Interface

- `--scope project|user` picks where a plugin or marketplace lives; `--global` runs `setup`, `doctor`, `sync` and `clean` machine-wide.
- `stdout` carries information and results, `stderr` debug, warnings and errors. A conflict or a skip is a warning, never an error.
- Exit `0` when the command did what was asked, `1` on a thrown error, an invalid flag, a missing TTY or a reported failure.
- `doctor` exits `1` on any project issue above information, drift being information; `doctor --global` exits `1` only on an error.
- Environment: `AIDD_TOKEN` hands a token for one run; `AIDD_USER_CONFIG_DIR` moves aidd's machine state, `AIDD_TELEMETRY_DIR` only the measurement stores.
- `AIDD_SKIP_UPDATE_CHECK=1` drops the update notice and release read, `AIDD_SKIP_MARKETPLACE_REFRESH=1` the refresh after a marketplace registers, and `AIDD_VERBOSE=true` acts as `--verbose`.
- A run ends when its action resolves: nothing is fired and forgotten, and the hot path stays offline.

## Distribution

- Published to npm as `@ai-driven-dev/cli`; the bin is `aidd`.
