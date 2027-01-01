---
description: how plugins are fetched and versioned
---

# Distribution

Callers ask `distribution` where content comes from; it asks back no one but `auth`, for the token a private source needs.

- Every foreign catalogue shape has its own parser in `cli/src/contexts/distribution/domain/catalog-parsers/`, yielding the one catalogue shape; nothing above the domain branches on origin.
- A plugin's latest available version is its catalogue entry's; its installed version is the manifest's.
- Every hosted catalog is named `aidd-framework`. A tool's version tag is immutable; its stable branch moves only forward, to a tagged commit, after the tool's own client installed from that tag.
- A model variant is a channel `<tool>-models` with its own `<tool>-models-v<semver>` tags, published beside the default catalog and never read as it. `aidd setup` registers it for a host on the preset its profile hosts, proving the held release by the URL and ref the host recorded; an unreadable ref is re-registered.
- Written limit: a published catalog is rebuilt from the sources at the tag; its bytes are not compared with the release ZIP.
