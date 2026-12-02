# CLI Mutation

`cli/mutation-scopes.json` declares one Stryker scope per context, plus `shared` and `shared-infrastructure`, each by glob; `pnpm test:mutation:<scope>` runs one.

- Only `telemetry` and `shared` carry a breaking floor; each runs on a pull request whose source or tests touch it.
- Every other scope runs weekly or by hand, reports its score and never fails on it.
- A change to `cli/stryker.conf.json`, `cli/vitest.mutation.config.ts` or the scopes file runs every scope.
- A floor is raised to the measured score after a run, never lowered without a written reason.
- Static mutants, in module-level declarations such as profiles, are ignored; the profile conformance suite holds those declarations instead.
- `cli/tests/architecture/mutation-covers-source.arch.test.ts` fails when a source file falls outside every scope or a scope lacks its script.
