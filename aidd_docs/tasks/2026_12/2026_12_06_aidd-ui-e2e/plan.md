---
objective: "Every case of journeys.md passes on the matrix, the skills are lean, and aidd-ui ships stable."
status: in-progress
---

# Plan: aidd-ui to production

Source: `journeys.md`. Phases 1 to 5 stack on `feat/aidd-ui-handoff`, each one pull request, in order. Phases 6 to 8 start from `next`, each in its own copy, in parallel; phase 6 follows the merge of phase 1. Each phase writes its tests first and proves each with a mutation; none reads skill prose.

## Phases

| #   | Phase | File | Depends on |
| --- | ----- | ---- | ---------- |
| 1 | A1 `feat` say per state what loads a coded screen's capture, and `fix` refuse a handoff over another task's ui.md | [`phase-1.md`](./phase-1.md) | none |
| 2 | A2 `fix` stop judging the reply at turn end | [`phase-2.md`](./phase-2.md) | 1 |
| 3 | A3 `fix` prose fixes, one commit each, only for a case red on the parent: brand from a document, deprecate a screen, tone reach, a validated element's change in its own task folder | [`phase-3.md`](./phase-3.md) | 2 |
| 4 | A4 `feat` audit a project's UI into a report that fixes nothing | [`phase-4.md`](./phase-4.md) | 3 |
| 5 | A5 `feat!` drop the UI pillar the aidd-ui audit owns | [`phase-5.md`](./phase-5.md) | 4 |
| 6 | B1 `feat` run the UI capability before a ticket's plan | [`phase-6.md`](./phase-6.md) | 1 |
| 7 | B2 `feat` route a refinement that changes UI to the UI capability, and point onboarding at the first UI step | [`phase-7.md`](./phase-7.md) | none |
| 8 | B3 `test` assert each tool's build ships every skill's scripts | [`phase-8.md`](./phase-8.md) | none |

## External sources

| URL  | What it settled |
| ---- | --------------- |
| none | none            |

## Impact

| Category | Verdict and evidence | Handled in |
| -------- | -------------------- | ---------- |
| documentation | `journeys.md` names each engine case's test; the catalog is edited by hand | 3, 4 |
| regression | the audit pillar leaves aidd-dev with a BREAKING CHANGE footer and its baseline keys | 5 |
| hook contract | the hook reads no reply, and every other check keeps to the contract of `docs/ARCHITECTURE.md` | 2 |
| release | after the phases: the matrix runs and a red case is fixed; Lean renders `look` per theme and width, adds each finding's owner, writes `review` and `choose` from the pasted feedback, fixes messages that contradict the engine, generates the shared rules from one source, then one PR per skill to its budget; aidd-ui ships stable with its status in `docs/assets/plugins/plugins.json`, `recommended` false, and one description in `plugin.json` and `marketplace.json` | none |
| merge order | the person merges the open aidd-ui pull requests below `next`, each retargeted to `next` before its base merges, then each phase above in order; phase 5 stays its own PR so its BREAKING CHANGE footer reaches aidd-dev's path only | none |

## Decisions

| Decision | Why |
| -------- | --- |
| Capture data per state | a `## Capture` bullet per state in the screen's body, copied into `ui.md` as a Load cell; no frontmatter map, no rule demanding the bullet: a state with none gets an empty cell |
| C5 | engine half is a node test on fixture captures; the real half runs the project's capture on a copy, its dev server on localhost only and stopped after |
| Release | stable 1.0.0, kept off the curated install path |
| aidd-dev UI pillar | dropped in the same release as the aidd-ui audit |
| B3 guard | `handoff` refuses when `<folder>/ui.md` exists and lists an id this call does not name |
| B6 | 02 asks which elements a tone change reaches; each named one is bumped |
| E1 | one code row per element in `ui.md`, stated in `ui-limits.md`: no real project declares two platforms |
| E2 | contrast per theme stays an engine check; captures stay one per state |
| E3 | the hook judges no reply: the contract allows no neutral field for it, and a word list gives false positives; the skills' prose alone keeps replies plain |
| C1 | passes on "validated, fingerprint in history"; `publish` with no id is a release act |
| C2 | path is 06 then 06: the review reworks the record |
| Case wording | follows the engine where they differ (F3, F4, D3); status cells say done, never a hash |
| Audit report | `aidd_docs/tasks/<month>/<day>_ui-audit/report.md`, kind `ui-audit`, no `scope`; never `ui.md`; case id I1 |
| G2 | a stated limit: the backlog names the UI capability by description, no script decides it, and `aidd_docs/ui/` is unchanged until apply |
| G3 | onboarding names `aidd-ui:03-foundations` with code, `01-journeys` without; nothing when aidd-ui is not installed |
| Case runs | AI cases run by hand on a copy of a checkout, sessions deleted after; no seeder and no scorer ships |
| Lean budget | measured in each PR body with `wc -w`, no gate |
| Matrix | engine cases once as node tests; AI cases on Haiku, Sonnet, Codex; A1, B1, D2 also on Cursor, Copilot, OpenCode |
