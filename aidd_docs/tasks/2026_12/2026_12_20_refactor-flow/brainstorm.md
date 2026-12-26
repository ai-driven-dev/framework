# Refactor

For a developer who wants code improved without changing what it does: the flow pins the current behavior first, then refactors under that net, and opens a draft pull request.

## Clear

- Three layers, one job each: the flow owns the order, the pauses and the pull request; `aidd-dev:06-test` owns the safety net; `aidd-dev:07-refactor` owns the transformation.
- Frame scopes the code and one axis (cleanup, performance or architecture) with its constraints; interactive runs pause on that scope.
- Pin writes characterization or golden tests of the current behavior through a new `characterize` action of `aidd-dev:06-test`; they must pass on the untouched code, else the run stops.
- Volatile values (dates, ids, paths) are masked in golden output.
- A performance refactor takes a baseline measurement at Pin and a second one after, and the gain is reported with both figures.
- Deliver has the executor run `aidd-dev:07-refactor` on the axis, in small steps, never editing a pinned test.
- Assert, Review and Repair loop as in the other flows; the review also checks the pinned tests were left untouched.
- Publish opens the draft pull request and says which pinned tests stay (public behavior) and which are dropped (internal detail).
- A bug the net reveals is reported, never fixed inside the refactor.
- `aidd-dev:07-refactor` loses its security axis, which changes behavior on purpose and belongs to Fix Bug, and leaves the proof of preserved behavior to the flow.
- The audit report stays an input of `aidd-dev:07-refactor`.
- Interactive by default; `--auto` runs without pausing.

## Assumed

- The flow is built with `aidd-context:14-flow-generate` on the same norm as SDLC and Fix Bug.
- Its eval cases: a cleanup that pins before changing and leaves the net untouched, a refactor that breaks a behavior and is caught, and the interactive pause on the scope.
- The name "Refactor" is the one in #1508.

## Open

- None.
