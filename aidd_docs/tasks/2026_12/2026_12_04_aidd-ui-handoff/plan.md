---
objective: "A task's validated screens reach the code through its ui.md, and the implementation saves the captures the review asks for."
status: pending
---

# Plan: aidd-ui hands a task's screens to the code

Source: PR5 of `aidd_docs/tasks/2026_11/2026_11_06_aidd-ui-journeys/brainstorm.md` (`ui.md` and the capture of the real app), with `aidd_docs/tasks/2026_11/2026_11_07_aidd-ui-identity/spec.md` (capture path, aidd-ui never runs the app). Decision: the implementation saves the captures.

## Phases

| #   | Phase                                  | File                         | Depends on |
| --- | -------------------------------------- | ---------------------------- | ---------- |
| 1   | Engine writes a task's ui.md           | [`phase-1.md`](./phase-1.md) | none       |
| 2   | Skill that chooses the task's screens  | [`phase-2.md`](./phase-2.md) | 1          |
| 3   | The plan takes ui.md into account      | [`phase-3.md`](./phase-3.md) | 1          |
| 4   | Journeys start from the task's need    | [`phase-4.md`](./phase-4.md) | none       |

## External sources

| URL  | What it settled |
| ---- | --------------- |
| none | none            |

## Impact

| Category      | Verdict and evidence | Handled in |
| ------------- | -------------------- | ---------- |
| runtime       | the engine reads `aidd_docs/ui/` and writes one file outside it, in the task folder; the hook watches only `aidd_docs/ui/` and the code roots (`hook.cjs:33`), and `handoff` changes no record, so no turn holds on it. Whether the project has a test tool for its captures is unverified: ui.md names a capture no tool can take as the person's | 1 |
| regression    | low: a new command and a new skill; `skill.test.js` pins the skill folders (`FOLDERS`, l.12) against `plugin.json`'s `skills` (l.290), so both change. ui.md is no record kind, so the one-author-per-kind test (l.294) is untouched | 2 |
| architecture  | aidd-dev reads a task's `ui.md` as a file, through one findings row, and never names aidd-ui (`architecture.md`: only orchestration names a provider) | 3 |
| input         | 01 reads the task folder only to cite it in `history.md`; a spec or stories written there never reach the journeys | 4 |
| documentation | aidd-ui README (l.5, flowchart l.19, "six skills" l.29, scope), `plugin.json` description, generated catalog, `ui-limits.md` | 2 |

## Rules

| Rule | Why it applies |
| ---- | -------------- |
| aidd-ui writes only under `aidd_docs/ui/`, plus a task's `ui.md` and review (brainstorm) | the skill writes nothing else, never code |
| The engine alone writes what it derives (identity spec) | ui.md is derived from records, so the engine writes it |
| Write the test first, a mutation per guard (`coding-assertions.md`) | phase 1 is engine code |
| A skill runs end to end on two small models of different providers (`testing.md`) | phase 2 ships a skill |
| Skill prose follows `skill-authoring.md` (aidd-context's skill generator), checked by its `validate-skill.cjs` | phases 2 and 4 write skill prose |

## Decisions

| Decision | Why |
| -------- | --- |
| The engine writes ui.md, the skill only picks the screens | two runs on the same records give the same contract; a model never retypes ids, versions or paths |
| The implementation saves the captures, the person as fallback | aidd-ui never runs the app; the project's own test tools reach native apps no browser tool does |
| ui.md points to each record, copies none of its tokens | one fact, one home: the record and its render already hold them |
| ui.md has no contract beside the skill | the engine writes it, as `history.md`, and its tests pin its shape; a model never edits it |
| `handoff` is not an engine write for the hook (`ENGINE_WRITES`, `hook.cjs:22`) | it writes outside the design system, so Stop has nothing of its to check |
