---
description: CLI tests on real AI tools
---

# `smoke:real`

`pnpm smoke:real` drives the real AI tools in the real `HOME`: opt-in, local, never in CI or lefthook.

- However the run ends, a trap cleans up through `clean --force`, then `clean --scope user --force`.
- `clean --scope user --force` deletes only `aidd-framework`; a project `clean --force` removes the shared user-scope Cursor folder, so `doctor` reports its plugins missing until `aidd sync`.
