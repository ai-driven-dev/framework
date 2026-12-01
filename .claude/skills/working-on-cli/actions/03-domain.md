# 03 - Change a business rule inside a context

## Process

1. **Load.** Read [architecture.md](../references/architecture.md) and the `references/contexts/<ctx>.md`. The context's language is `src/contexts/<ctx>/glossary.md`: use its words, add one when a concept is new.
2. **Test first.** Write the failing test at the lowest level that proves the rule ([05-test.md](05-test.md)).
   - A characterization test comes first when no test covers the behaviour you are about to move.
3. **Decide.** The aggregate decides, the use case orchestrates.
4. **Shape.** Value objects are immutable, one repository per aggregate. A shape another context needs is a type in `contract/`.
5. **Respect the freeze.** Read the context page's "Never" list before touching what it freezes: its use-case tests, contract kits, e2e and goldens pin the output.
6. **Mutate.** Run `pnpm test:mutation:<ctx>` when you changed a rule, and kill the survivors with tests.
