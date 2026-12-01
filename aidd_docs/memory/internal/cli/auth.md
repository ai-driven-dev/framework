# Auth

One GitHub token gates private marketplaces and plugin sources; no user accounts. Language: `cli/src/contexts/auth/glossary.md`.

## Credentials

| Fact | Where |
| --- | --- |
| Source order | `sourcesInOrder` in `cli/src/contexts/auth/domain/credential-sources.ts`; user view in [`cli/README.md`](../../../../cli/README.md#authentication) |
| Record locations | [`cli/README.md`](../../../../cli/README.md#where-things-live); `AIDD_USER_CONFIG_DIR` moves the user record, keeping suites off a real profile |

- An `external` record always asks `gh`, whatever provider it names: only `gh` is ever written.
- Resolution (`firstToken`) skips a record that yields no token.
- Status (`activeCredential`) stops at the first record held: a tokenless project record hides the user's.
- Status never reads the command line; with `AIDD_TOKEN` set, it verifies that token with nothing on disk.
- A record breaking its invariants reads as none (`parseCredentialRecord`): a hand-written file authenticates nobody.
- The write is not atomic: no temp file and rename.

## Authorization and sessions

- A 401 surfaces at fetch time as `CatalogFetchAuthError`.
- No refresh: a `stored` token lives until `auth logout`, which removes the first record in level order.
- An absent `gh` or its 3 second timeout answers null silently; a non-zero exit aborts the command.
