# CLI Commands

Read them live with `aidd --help`; `cli/tests/golden/help-surface.golden.test.ts` holds the surface.

| Command | Does |
| --- | --- |
| `setup`, `doctor`, `sync`, `clean` | bring a project to a correct state, check it, keep it there, remove it |
| `framework`, `plugin`, `marketplace` | the framework, plugin and marketplace lifecycle, per project or machine |
| `auth` | the one GitHub token: [`auth.md`](auth.md) |
| `telemetry` | local token measurement: [`telemetry.md`](telemetry.md) |
| `translate <source>` | author side: a source into a target-native plugin tree |
| `update`, alias `upgrade` | the CLI itself |

## Interface

- `--scope project|user` picks where a plugin or marketplace lives; `--global` runs `setup`, `doctor`, `sync` and `clean` machine-wide.
- `doctor` drift is informational; it never gates the exit code.
- `clean` leaves the shared `aidd-framework` registration; `clean --global` purges it: [`decisions/clean-drives-the-host-cli.md`](decisions/clean-drives-the-host-cli.md).
- Channels and exit codes: the `working-on-cli` skill's [`references/architecture.md`](../../../../.claude/skills/working-on-cli/references/architecture.md), Process.
