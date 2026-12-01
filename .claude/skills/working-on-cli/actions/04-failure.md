# 04 - Errors, missing files, partial failure

## Process

1. **Load.** Read [architecture.md](../references/architecture.md) and the `references/contexts/<ctx>.md`.
2. **Type it.** A failure is a class in the `<owner>.error.ts` of its context, of `orchestration/`, of `presentation/`, or of `shared/domain/` when two contexts need it. It carries a code and its data, never text.
3. **Word it.** The words live in `src/presentation/errors/error-messages.presenter.ts`. Say what to do, not only what broke.
4. **Let it travel.** A use case in a context's `application/` never catches: `application-catches.arch.test.ts` fails on any catch.
5. **Report and continue.** A flow that must report one failure and continue catches in an orchestration scenario, on a line tagged `// @policy report-and-continue`, and collects `{ scope, error }` items so one scope never aborts the run.
   - No gate reads the tag: it is a convention (model: `src/orchestration/marketplace/refresh-marketplaces.use-case.ts`).
6. **Best effort.** A caller that treats an unreadable or missing file as absent calls `FileReader.readFileIfReadable` or `realpathIfResolvable` (`src/shared/ports/file-reader.ts`). The swallow sits in `shared/infrastructure/file-adapter.ts`, never in the use case.
7. **Adapters.** An adapter catches only to type a raw error. For a missing file, `whenAbsent` (`src/shared/domain/reading/json-file.ts`) returns the fallback for `ENOENT` only and rethrows the rest.
8. **Test.** Assert the failure by its code and data, never its sentence; wording is tested at the presenter.
