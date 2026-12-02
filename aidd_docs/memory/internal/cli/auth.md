# Auth

The `auth` context keeps, finds, checks and removes the one GitHub token; it makes no business call itself.

- Source order, first token wins: the `--token` flag, then `AIDD_TOKEN`, then the project record (`<root>/.aidd/auth.json`), then the user record. `sourcesInOrder` in `cli/src/contexts/auth/domain/credential-sources.ts` holds it.
- `auth status` shows a tokenless project record over the user's, though a fetch skips it for the user's token.
- No roles or scopes; no command is refused for lacking a token. A 401 surfaces at fetch time as `CatalogFetchAuthError`.
- No refresh: a `stored` token lives until `auth logout`.
