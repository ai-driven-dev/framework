---
description: decision on uninstalling
---

# `clean` drives the host's own CLI

`clean` never writes a host registry by hand.

## Project scope, in order

1. Host CLI: `uninstallPlugin` per recorded ref, then `removeMarketplace` at its scope.
2. Remove tracked, merge and plugin files.
3. Remove `.aidd/` last: step 1 needs `.aidd/cache/`.
4. Remove untracked machine-local files: Claude's `settings.local.json`, a project-merged `.cursor/hooks.json` and its `.cursor/hooks/<plugin>/`.
5. Leave user-scope plugin folders to the user manifest.
6. Purge each driven tool's `pluginCacheDir` under the same containment.

- Only Copilot force-removes; Claude and Codex may refuse a marketplace holding plugins.
- A binary off `PATH` is named, left alone.
- User-scope deletion refuses a `..` segment or a symlink created after install.
- A dry run lists the same, dropping nothing.

## Ownership

- Project clean keeps the shared `aidd-framework` registration and warns with its entry and cache path.
- A ref the user manifest claims exactly as `<plugin>@<catalogue>` is machine-owned; project clean never uninstalls it.
- A catalogue a machine ref claims stays registered; one no user manifest proves unshared is left for manual cleanup.
- A host ref no claim names, on a catalogue aidd owns, is the person's own: never adopted or uninstalled; its catalogue stays registered.
- User clean and `marketplace remove` refuse such a ref, and refuse the registration on a catalogue aidd does not own.

## Cache purge

| Host declares | Purge | Measured |
| --- | --- | --- |
| Claude: `marketplaceRegistry` and `pluginCacheDir` | full, once a fresh registry read omits the host | leaves the tree marked `.orphaned_at` |
| Codex: `pluginCacheDir` alone | only once proven empty | `plugin remove` leaves an empty shell |
| Copilot: neither | never | none |

## `clean --global`

- Purges the shared source and AIDD-owned user plugins once no project depends on them.
- Without a user manifest (project-scope `setup` writes none), steps 1 to 3 are skipped, saying so.
- A live project in `references.json` or an active dependent blocks removal, even with `--force`.
- Steps 1 and 2 run at user scope, for native refs AIDD enabled and claimed.
- An absent binary, failed unregister, unreadable claim or unsafe path aborts; the manifest stays.
- Then a fixed whitelist, each re-resolved through `realpath` and `isStrictlyWithin`: `cache/built/`, both `update-check.json`, the empty `cache/`, `references.json`.
- Without `--force`, it confirms, naming the source, built versions and live projects.
