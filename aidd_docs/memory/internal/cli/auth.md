# Auth

The `auth` context keeps, finds, checks and removes the one GitHub token; it makes no business call itself.

- Source order, first token wins: the `--token` flag, then `AIDD_TOKEN`, then the project record (`<root>/.aidd/auth.json`), then the user record. `sourcesInOrder` in `cli/src/contexts/auth/domain/credential-sources.ts` holds it.
- A record's method is `stored` (a token in `auth.json`) or `external` (asked of `gh` at read time).
- Status stops at the first record held: a tokenless project record hides the user's. Resolution skips a record that yields no token.
- No roles or scopes; no command is refused for lacking a token. A 401 surfaces at fetch time as `CatalogFetchAuthError`.
- No refresh: a `stored` token lives until `auth logout`.
- A missing `gh` or its 3 second timeout answers no token silently; a non-zero exit aborts the command.
