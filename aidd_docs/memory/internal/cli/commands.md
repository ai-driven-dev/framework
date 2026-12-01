# CLI Commands

## Interface

- `--global` runs `setup`, `doctor`, `sync` and `clean` machine-wide (`--scope user` is its former spelling).
- Channels and exit codes: the skill's [`references/architecture.md`](../../../../.claude/skills/working-on-cli/references/architecture.md), Process.
- `doctor` drift is informational; it never gates the exit code.

### Targeted user-scope `plugin update`

- A file-copied plugin (Cursor) is rematerialized from the built tree; a native ref goes to the host's CLI through `RefreshHostPlugin`, gated by `refreshesOnePlugin`.
- Only Copilot declares `updateVerb` (`tool-profiles/copilot.ts`); Claude and Codex declare none, so they refuse and point to `marketplace refresh` or `framework update`.
