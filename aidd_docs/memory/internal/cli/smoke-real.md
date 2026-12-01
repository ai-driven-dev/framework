# `smoke:real`

`cli/scripts/smoke-real.sh` is the one check reaching a real AI tool's own registry: opt-in, local, never in CI or lefthook.

- `HOME` stays real; `AIDD_USER_CONFIG_DIR` moves into the run's temp root, and `identity.json` follows it, in `<user config dir>/telemetry`.
- `clean --scope user --force` deletes only `aidd-framework`; another machine-scope entry survives, pointing at a removed `cache/built/`.
- A project `clean --force` removes the shared user-scope Cursor folder; `doctor` then reports its plugins missing until `aidd sync`.
