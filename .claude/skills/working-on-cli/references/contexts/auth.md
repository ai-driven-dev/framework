# auth

One GitHub credential: kept, found, checked, removed, never used for a business call. Where a 401 surfaces and the source order (`sourcesInOrder`): [auth.md](../../../../../aidd_docs/memory/internal/cli/auth.md).

## Never

- Refuse a command for a missing token.
- Restate the source order outside `auth.md`.

## Exceptions

- `CachedTokenProvider` is not a command but sits in `application/`: the published `TokenProvider` needs memo and logs, which the domain may not hold.
- auth keeps its own permission code (`credential-record-file-adapter.ts`): the shared `PrivateStorage` has no delete and grants a directory where auth grants the file.
- The `gh` contract's real arm runs on POSIX only (`describe.skipIf`): `spawnSync` resolves no `.cmd` and the repository fakes binaries with `#!/bin/sh`.
