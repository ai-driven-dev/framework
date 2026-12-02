# Auth

One GitHub token gates private marketplaces and plugin sources; no user accounts. Language: `cli/src/contexts/auth/glossary.md`.

- Source order: `sourcesInOrder` in `cli/src/contexts/auth/domain/credential-sources.ts`; user view in [`cli/README.md`](../../../../cli/README.md#authentication).
- A record's method is `stored` (a token in `auth.json`) or `external` (asked of `gh` at read time).
- Status stops at the first record held: a tokenless project record hides the user's. Resolution skips a record that yields no token.
- No roles or scopes; no command is refused for lacking a token. A 401 surfaces at fetch time as `CatalogFetchAuthError`.
- No refresh: a `stored` token lives until `auth logout`.
- A missing `gh` or its 3 second timeout answers no token silently; a non-zero exit aborts the command.
- `AIDD_USER_CONFIG_DIR` moves the user record, keeping suites off a real profile.
