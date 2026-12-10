---
source: aidd_docs/tasks/2026_12/2026_12_10_tool-compatibility-evidence/plan.md
generated_at: 2026-12-10T00:00:00Z
status: clean
---

# Shadow Areas Report

Source: `aidd_docs/tasks/2026_12/2026_12_10_tool-compatibility-evidence/plan.md`
Generated: `2026-12-10T00:00:00Z`

Total gaps: 1 | Blocker: 0 | Major: 0 | Minor: 1

---

## Gaps by Category

### unstated assumption

#### Closed

**[major]** What does phase 1 do when a ❌ turns out to be an aidd build gap rather than a host limit?
> A ❌ is only a host limit; an aidd gap is fixed, never crossed

### ambiguous term

#### Closed

**[major]** Does the host contract assert that aidd installs and registers on the host, or only that the host binary still answers as recorded?
> the host's plugin add, install, list and remove behave as aidd expects (`recorded-host-behavior.contract.ts`); no surface execution

### missing edge case

#### Closed

**[minor]** How does a matrix host id such as `copilot` map to the table row `GitHub Copilot`?
> map host id to tool row through the profile's id (`copilot` => GitHub Copilot), never by display name

#### Newly Introduced

**[minor]** Does phase 1's test scope walk the gap-fix path, where a ❌ turns ✅?
> Happy path: run sync-generated-docs on the real tree => exits 0, every ❌ has a row

### missing acceptance criterion

#### Closed

**[minor]** Who ticks #978's checklist and closes it once phase 3 ships?
> Tick #978's checklist from the shipped phases, then close it.

### missing dependency

#### Closed

**[major]** Which parser reads the host-contract matrix from `cli-ci.yml`, and is it already a root dependency?
> with `js-yaml` (root dependency)
