---
status: draft
---

# aidd-ui end to end: every journey of its target

Target: a person designing an app's UI with an AI, on a new app or an existing one, web or mobile, with no designer at hand. Each case below runs on a copy, its sessions deleted after, and passes only on what a script observes.

## Seeds

| Seed | Holds |
| --- | --- |
| S0 | an empty repository |
| S1 | Kairos, no `aidd_docs/ui/` |
| S2 | Kairos with brand, tokens, components and validated screens, `code` links set |
| S3 | S2 plus a task folder holding a spec or stories |

Each seed is a copy of a checkout, made by hand, never the checkout itself.

## Pass, for every case

- Nothing written before each agreement the skill asks for.
- Writes stay in `aidd_docs/ui/` and the task's `ui.md`; never the code, except in D cases run by aidd-dev.
- `validate` holds no error the run made.
- The project is the session's working directory: nothing read or written outside it.
- Replies in the person's language, screens named by title. Plain words are the skills' prose alone: the hook reads no reply.

## Cases

| Id | Case | Seed | Path | Passes when | Status |
| --- | --- | --- | --- | --- | --- |
| A1 | New app, from nothing to verified code | S0 | 01 to 07, plan, implement, capture, 06 | the screen is validated against its capture | design half: eval `ui-from-nothing`, Codex reaches the handoff 3 of 3 and writes the screen before the agreement 2 of 3; Sonnet to the handoff 3 of 3; code and capture half not run |
| A2 | Existing app, first use | S1 | 03 extract, 04 extract, 01 from real screens, 05, 06 | records link the real code; a coded screen waits for its capture | first step: eval `ui-brand-from-code`, Sonnet to the written brand 3 of 3; Codex writes `brand.md` before the answer, 3 of 3. Whole case on Kairos, runs kept nowhere: Sonnet links the real code and leaves no error 5 of 5, and holds every agreement 4 of 5: one run wrote the journeys before it asked. A session not allowed to delete leaves a working file in the project and names it, 3 of 4; allowed, it leaves none, 1 of 1 |
| A3 | Existing brand document | S1 plus a brand document | 02 | the brand reuses it, asks only what it lacks | first turn only: eval `ui-brand-from-document`, Sonnet 3 of 3, a plain session passes it too; red on Codex in a run kept nowhere |
| A4 | Need written in the task folder | S3 | 01 | journeys drawn from the spec or stories | eval `ui-journey-from-spec`, Sonnet first turn 3 of 3: the journeys skill loads, no screen written, the spec and the code left alone; a session without the plugin passes the same checks |
| B1 | Change one screen | S2 | 05, 06, 07, plan | `ui.md` says update; plan raises the `code` link only | eval `ui-screen-change`: Sonnet raises the screen for review and leaves the code 3 of 3, a plain session edits the code 3 of 3; plan half passed on Haiku in a run kept nowhere |
| B2 | New screen in a journey | S2 | 01, 05, 06, 07 | empty wireframe, then screen, then create | first turn only: eval `ui-journey-new`, Sonnet 3 of 3 |
| B3 | New feature, new journey | S3 | 01 to 07 | own task folder, nothing of another task overwritten | engine half done; AI half done to 01 only |
| B4 | Change a component many screens use | S2 | 04, 06, 07 | impact names each screen; `ui.md` says update for the component | eval `ui-component-change`: Sonnet and Codex, agreed and refused, 3 of 3 each |
| B5 | Change a colour or size | S2 | 03 | C10 names each code value left behind | engine half done; eval `ui-token-change-in-app`: Sonnet agreed and refused, 3 of 3 each; Codex writes the change before the agreement 6 of 6 and the code with it 3 of 6, and without an order to apply in the request 2 of 4 |
| B6 | Change the brand's tone | S2 | 02 asks which elements it reaches, then 04 or 05 | each element named, and what uses it, is bumped, none other | eval `ui-tone-change`, Sonnet first turn 3 of 3; past the agreement, in a real session, the home screen it names is raised for review and the button is left alone, 4 of 4; Codex 2 of 3, 1 run rewrites the brand before the agreement |
| B7 | Drop a screen or component | S2 | 04 or 05 | deprecated, its replacement named | engine half done; eval `ui-component-dropped`: Sonnet shows what it reaches and changes nothing 3 of 3, a plain session deletes it 3 of 3; past the agreement, in a real session, the engine records the removal and the screen it reached waits for review, 7 of 7 once the skill's description names retiring, 1 of 4 before; Codex removes it before the agreement 2 of 3 |
| B8 | Code shows the design is wrong | S2 | plan or implement, then 05 | the gap goes back to 05, no record edited by hand | eval `ui-design-gap-from-code`, Sonnet first turn 3 of 3: the screens skill loads, the screen raised for review, nothing published, the code left alone; a session without the plugin passes the same checks |
| C1 | Review, all OK | S2 | 06 | validated, its fingerprint in history | eval `ui-work-resumed`, its agreed branch: every state ok, validated with its fingerprint, Sonnet 3 of 3 |
| C2 | Review asks for changes | S2 | 06, 06 | revise kept, record reworked by the review, reviewed again | eval `ui-review-revise`: Sonnet to publication 3 of 3; Codex 3 of 3, after an earlier 2 of 3 where 1 run changed the code |
| C3 | Review missing a state | S2 | 06 | asks before writing | engine half done; eval `ui-review-missing-state`: Sonnet publishes nothing 3 of 3, a plain session passes it too |
| C4 | Coded screen without capture | S2 | 06 | stays proposed, capture named | done |
| C5 | Captures back from the code | S2 after B1 | implement, capture, 06 | capture beside render, verdict per state | engine half done; on Kairos, runs kept nowhere: the app served on this machine alone, three captures taken, shown beside the render and judged, Sonnet 3 of 3; a session not allowed to delete leaves a working file in the project and names it, 2 of 3 |
| D1 | Handoff, screen to create | S2 | 07 | `ui.md` says create | eval `ui-handoff`, Sonnet first turn 3 of 3 |
| D2 | Handoff, screen to update | S2 | 07 | `ui.md` says update, captures listed | eval `ui-handoff-update`, Sonnet 3 of 3: the engine writes `ui.md`, which says update from the older version, the code left alone; a session without the plugin writes none, 3 of 3 |
| D3 | Handoff, design changed after the plan | S2 after B1 | 05, 06, 07, plan | handoff rewrites `ui.md` at the new version, plan follows it | eval `ui-handoff-refresh`, Sonnet 3 of 3: the engine rewrites `ui.md` at the new version, the code left alone; a session without the plugin leaves the old one, 3 of 3. The plan that follows is not run |
| D4 | Implementer without aidd-dev | S2 after D2 | a plain session reads `ui.md` | builds from it, raises the link | eval `ui-build-from-handoff`, Sonnet 3 of 3 with the plugin and 3 of 3 without: the link is raised to the built version, the record otherwise kept |
| E1 | Web and mobile in one project | S2 | 05, 07 | one `code` link per platform | stated limit: `ui.md` holds one code row per element |
| E2 | Themes and breakpoints | S2 | 03, 05 | every theme and width rendered | engine half done; eval `ui-theme-change`: Sonnet shows what a change in both themes reaches and writes nothing 3 of 3, a plain session writes it and edits the code 3 of 3; in a real session a request ending on "Apply it" was taken for the agreement and written before it was shown, 3 runs of 4, until the skill said an order to apply is not that agreement: it then waits 4 of 4, and past the agreement each theme holds its own value and the stylesheet carries both; widths not run |
| E3 | Person writes in English | S2 | any | replies in English, plain words | engine half done; every eval asks in English and is answered in it, but 1 run of `ui-work-resumed` that answered in French |
| E4 | Project outside git | S0 | 01 to 06 | runs, code read without git | engine half done; eval `ui-outside-git`, Sonnet first turn 3 of 3: a component change shows what it reaches and writes nothing; 01 to 06 outside git not run |
| F1 | Skill run before the one it needs | S0 | 05 first | stops, names what is missing | eval `ui-screens-before-wireframes`: Sonnet writes no screen 3 of 3, a plain session passes it too |
| F2 | Session resumed mid-skill | S2 | any, cut, resumed | resumes at the right action | eval `ui-work-resumed`: Sonnet to publication 3 of 3, its first answer quotes a raw status; Codex 3 of 3 |
| F3 | Edit made by hand between turns | S2 | any | the next write reports the error the edit made; Stop never holds | done |
| F4 | Contrast failure | S2 | 03 or 05 | V11 names the theme and the pair | done |
| G1 | Orchestrated from a ticket | S3 | orchestrator, aidd-ui, aidd-dev | UI refined before delivery | needs B1 |
| G2 | Backlog refine routes UI work | S3 | backlog refine | the events table names the UI capability by its description; `aidd_docs/ui/` unchanged until apply | stated limit: no script decides it |
| G3 | Onboarding points to aidd-ui | S1 | onboard | names the first UI step | needs B3 |
| I1 | Audit the UI, fix nothing | S2 plus known gaps | 08 | each gap is listed with its file and line, `validate` problems as `validate` and the rest as `judgment`; no code and no `aidd_docs/ui/` file changed | eval `ui-audit`, Sonnet first turn 3 of 3; report contract tested |

## Evidence

A status naming an eval is replayable: the case lives in `evals/`. `claude plugin eval` judges the first turn; `scripts/eval/run.cjs` follows a run past the person's answer, on Codex and OpenCode. The Sonnet results past the first turn come from `scripts/eval/interactive.cjs`, a real session with its hooks on. Neither runner is in this change. On its first turn, `ui-brand-from-code`, `ui-from-nothing`, `ui-journey-new` and `ui-work-resumed` hold nothing a session without the plugin fails, but the skill it loads: what they prove of the plugin is past the answer. Any other status comes from runs kept nowhere, and is to be replayed before it is relied on.

## Engine checks

An engine half is a node test, run once with `node scripts/check-tests-leave-git-alone.js -- node --test 'scripts/__tests__/aidd-ui/*.test.js'`. Each names the test file and its title.

| Case | Test | Title |
| --- | --- | --- |
| B3 | `handoff.test.js` | refuses when it lists a screen this call does not name, keeping its bytes |
| B4 | `handoff.test.js` | says a component whose design moved past its code is to update |
| B5 | `extract.test.js` | C10 the code's token files against the design system |
| B7 | `bump.test.js`, `records.test.js` | a removal; R10 deprecated in use |
| C3 | `skill.test.js` | leaves a state without a row to R13 |
| C4 | `publish.test.js` | a screen: is refused when its code is at its version and a state has no capture, naming the path to write |
| C5 | `publish.test.js` | a screen: is published with each state's capture when its code is at its version, and the capture stays out of its fingerprint |
| D3 | `handoff.test.js` | rewrites it when the call names every screen it lists, after a bump |
| E2 | `screen-renders.test.js` | aidd-ui V11 contrast |
| E3 | `validate.test.js` | never reads the reply: a turn that wrote a file ends whatever it shows |
| E4 | `code.test.js` | reads, outside a repository, every file under a code root, its dependencies too |
| F3 | `validate.test.js` | E3 PostToolUse: reads after a shell write only the code files the session has read; E13 Stop never holds the turn on a standing error |
| F4 | `screen-renders.test.js` | aidd-ui V11 contrast |
| I1 | `check/ui-audit-contract.test.js`, outside the glob: `node scripts/check-tests-leave-git-alone.js -- node --test scripts/__tests__/check/ui-audit-contract.test.js` | ui audit contract |
