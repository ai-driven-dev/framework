# CLI

## Commands

| Command | Does |
| --- | --- |
| `setup` | installs the framework and plugins for the named tools; `--global` for the machine |
| `doctor`, `sync`, `clean` | report drift, repair it, remove what was installed |
| `framework` | installs, removes or updates the framework on installed tools; lists rules; validates recipes |
| `plugin`, `marketplace` | the plugin and marketplace lifecycle, per project or per machine |
| `auth` | the one GitHub token: `login`, `logout`, `status` |
| `telemetry` | local token measurement: `on`, `off`, `ingest`, `report`, `task`, `identity`, `forget` |
| `translate <source>` | author side: a source into a target-native plugin tree |
| `update`, alias `upgrade` | replaces the installed CLI |

- `aidd --help` is the only list that stays true.
- Before editing under `cli/`, load the `working-on-cli` skill and follow the action for your change.

## Interface

- `--scope project|user` picks where a plugin or marketplace lives; `--global` runs `setup`, `doctor`, `sync` and `clean` machine-wide.
- `stdout` carries information and results, `stderr` debug, warnings and errors. A conflict or a skip is a warning, never an error.
- Exit `0` when the command did what was asked, `1` on a thrown error, an invalid flag, a missing TTY or a reported failure.
- `doctor` exits `1` on any issue above information; drift alone is information.
- A run ends when its action resolves: nothing is fired and forgotten, and the hot path stays offline.

## Distribution

- Published to npm as `@ai-driven-dev/cli`; the bin is `aidd`, built from `cli/src/cli.ts` to `dist/cli.js`.
