# Distribution

Where a plugin's content comes from: registered marketplaces, source trust, cache and fetch. Language: `cli/src/contexts/distribution/glossary.md`.

## Publication

- A hosted catalog is named `aidd-framework` for every tool, so a host never holds two plugin ids; a catalog with another name is refused before anything is pushed.
- A tool's version tag is immutable and published first. The stable branch moves only to a tagged commit, only forward, and only after the tool's own client installed every plugin from that tag at the expected version: a branch whose tip carries no release tag, or a tag built on an older history, is refused.
- A run reaches a remote through `CatalogRemote.session`, one scratch repository per execution, removed when the work ends. Git is stripped of every `GIT_*` variable of the process; `--redirect` is the one `GIT_*` setting the CLI writes, and it passes the same pair to the hosts' profiles.
- Written limit: the catalog is rebuilt from the release sources at the tag, and its bytes are not compared with the attached ZIP.

## Gotchas

- `marketplace add --overwrite` removes the old entry before fetching: a failed fetch leaves no entry.
- `cli/tests/orchestration/marketplace/marketplace-add-order.integration.test.ts` pins that order.
