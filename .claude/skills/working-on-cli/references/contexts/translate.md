# translate

How a canon plugin is rewritten for one tool in memory, and how the result is written to disk for `aidd translate`.

## Rules

- The engine writes nothing; `DiskSink` writes every artifact kind through the contract and, on top of the engine, rewrites only relative links and the plugin-root token and path.
- A rewrite is proven on a fixture carrying the marker it rewrites.

## Exceptions

- Install and `DiskSink` differ in bytes only where `DIVERGENCES` in `translate-distribution-conformance.integration.test.ts` says: the `{{TOOLS}}` placeholder, a decision recorded with the CLI architecture. The list only shrinks.
- `domain/engine.ts` still calls two planners (`buildPlans`, `installPlan`) because the frozen goldens hold different install and build bytes; closes when the owner picks which sink's bytes win and one golden is re-baselined.
