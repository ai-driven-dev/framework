# `smoke:real`

`pnpm smoke:real` runs `cli/scripts/smoke-real.sh` against the real AI tools' own registries on the developer's machine: opt-in, never in CI or lefthook. `cli/scripts/smoke-tools.sh` relocates `HOME`, so it proves the CLI called a host, never that the host registered anything.

- Its marketplace names are unique per run, never the reserved `aidd-framework`, which `setup` always takes and a real machine already carries.
- Every `--scope user` call passes `--no-default-marketplace`, or each host registers the reserved name.
- `HOME` stays real; `AIDD_USER_CONFIG_DIR` moves into the run's temp root.
- However the run ends, a trap cleans up through `clean --force`, then `clean --scope user --force`.
- `clean --scope user --force` deletes only `aidd-framework`; a project `clean --force` removes the shared user-scope Cursor folder, so `doctor` reports its plugins missing until `aidd sync`.
