---
description: CLI authentication
---

# Auth

The `auth` context keeps, finds, checks and removes the one GitHub token; it makes no business call itself.

- Source order, first token wins: `sourcesInOrder` in `cli/src/contexts/auth/domain/credential-sources.ts`.
- `auth status` shows a tokenless project record over the user's, though a fetch skips it for the user's token.
- No roles or scopes; no command is refused for lacking a token. A 401 surfaces at fetch time as `CatalogFetchAuthError`.
- No refresh: a `stored` token lives until `auth logout`.
