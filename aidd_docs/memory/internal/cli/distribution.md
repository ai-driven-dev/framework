# Distribution

Callers ask `distribution` where content comes from; it asks back no one but `auth`, for the token a private source needs.

- Every foreign catalogue shape has its own parser in `cli/src/contexts/distribution/domain/catalog-parsers/`, yielding the one catalogue shape; nothing above the domain branches on origin.
- A plugin's latest available version is its catalogue entry's; its installed version is the manifest's.
- `marketplace add --overwrite` removes the old entry before fetching: a failed fetch leaves no entry. `cli/tests/orchestration/marketplace/marketplace-add-order.integration.test.ts` pins that order.
