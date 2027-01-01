# Skill Catalog

The exhaustive list of AIDD plugins, skills, and actions. Skills are invoked through your AI tool by their `plugin:NN-slug` name (slash command, MCP, or natural-language trigger). Actions are the internal steps a skill runs; you do not call them directly. Hooks need `node` on your `PATH`; which tools run them is in [Compatibility](COMPATIBILITY.md).

- [aidd-context](#-aidd-context) - knowledge production
- [aidd-dev](#-aidd-dev) - code transformation
- [aidd-pm](#-aidd-pm) - product management
- [aidd-refine](#-aidd-refine) - meta-cognition
- [aidd-vcs](#-aidd-vcs) - version control workflows
- [aidd-orchestrator](#-aidd-orchestrator) - delivery flows and backlog
- [aidd-ui](#-aidd-ui) - UI / UX (off the curated path)
- [aidd-telemetry](#-aidd-telemetry) - token measurement for Claude Code and Codex (🧪 beta, off the curated path)
- [aidd-qa](#-aidd-qa) - acceptance QA (🔭 preview, off the curated path)

---

## 🧭 aidd-context

Bootstrap, project init, context-artifact generation, diagrams, learning, and exploration.

| Skill                  | Role                                                                          | Actions                                                                                                  |
| ---------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `00-onboard`           | Guide the project's journey through AIDD, from first setup to shipping a feature | `01-scan`, `02-assess`, `03-present`, `04-run`                                                            |
| `01-bootstrap`         | Imagine and validate a new SaaS architecture, output an `INSTALL.md`          | `01-gather-needs`, `02-propose-candidates`, `03-audit-candidates`, `04-pick-and-design`, `05-write-install-md` |
| `02-project-memory`    | Give the AI a memory of the project, wired into the tools you use              | `01-scan`, `02-write`, `03-check`, `04-sync`                                                             |
| `03-context-generate`  | Router that dispatches an artifact-generation request to the dedicated generator below | delegates to `04`–`08` (and plugins / marketplaces)                                            |
| `04-skill-generate`    | Generate a router-based skill across the host AI tool(s)                       | `01-scope`, `02-plan`, `03-write`, `04-validate`                                                         |
| `05-rule-generate`     | Generate a coding rule that governs editor and agent behavior                 | `01-frame`, `02-draft`, `03-plan`, `04-write`                                                            |
| `06-agent-generate`    | Generate an agent across the host AI tool(s)                                   | `01-frame`, `02-write`, `03-validate`                                                                    |
| `07-command-generate`  | Generate a flat slash command across the host AI tool(s)                       | `01-capture-command`, `02-write-command`, `03-validate`                                                  |
| `08-hook-generate`     | Generate a lifecycle hook in each host AI tool's native format                 | `01-frame`, `02-plan`, `03-write`, `04-verify`                                                           |
| `09-mermaid`           | Generate Mermaid diagrams via a plan-validate workflow                        | `01-mermaid`                                                                                             |
| `10-learn`             | Capture learnings, conventions, and decisions into memory, decisions, rules   | `01-gather`, `02-assess`, `03-write`, `04-sync`                                                          |
| `11-explore`           | Survey the project across tooling, context, and codebase, then drill into one axis | `01-survey`, `02-drill`                                                                                  |
| `12-cook`              | Manage and validate technical project or bundled recipes                       | `01-list`, `02-upsert`, `03-research`, `04-apply`, `05-validate`                                         |
| `13-access-check`      | Check, read-only, each service link in project memory against this machine     | `01-check`                                                                                               |
| `14-schedule-generate` | Configure a scheduled agent task and prove it on one real run before enabling it | `01-configure`, `02-test` |
| `15-flow-generate`     | Create or revise a flow that orchestrates skills and agents                    | `01-define`, `02-write`, `03-verify`                                                                     |

<!--extras-aidd-context:start-->

**Hooks**

| Event | Matcher | Runs | Verdicts | Cases |
| --- | --- | --- | --- | --- |
| `SessionStart` | - | `hooks/memory.cjs` `load` | `continue` `inform` | `malformed-marker` `duplicated-marker` `unpaired-marker` `markers-out-of-order` `markers-in-fence` `foreign-line` `not-written` `lost-line` `lost-lines` |
| `SessionStart` | - | `hooks/artifacts.cjs` `start` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |
| `PostToolUse` | `Write\|Edit\|Bash\|Shell\|bash\|PowerShell` | `hooks/artifacts.cjs` `mark` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |
| `Stop` | - | `hooks/memory.cjs` `sync` | `continue` `inform` | `malformed-marker` `duplicated-marker` `unpaired-marker` `markers-out-of-order` `markers-in-fence` `foreign-line` `not-written` `lost-line` `lost-lines` |

<!--extras-aidd-context:end-->

## 💻 aidd-dev

Code transformation: plan, implement, assert, audit, review, test, refactor, debug, batch.

| Skill           | Role                                                                       | Actions                                                                         |
| --------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `01-plan`       | Turn a request, ticket, or file into a phased implementation plan: gather, explore, wireframe, plan | `01-gather`, `02-explore`, `03-wireframe`, `04-plan`          |
| `02-implement`  | Execute a plan phase by phase until 100% complete                          | `01-implement`                                                                   |
| `03-assert`     | Assert the work against the project's coding assertions                   | `01-assert`                                                                      |
| `04-audit`      | Read-only codebase audit across quality pillars                            | `01-code-quality`, `02-architecture`, `03-security`, `04-dependencies`, `05-performance`, `06-tests` |
| `05-review`     | Read-only review of a diff - code quality and feature behavior             | `01-prepare`, `02-review`, `03-conclude`                                          |
| `06-test`       | Write tests from the expected behavior, or pin the current one before a change | `01-list`, `02-specify`, `03-characterize`, `04-prove` |
| `08-debug`      | Diagnose a bug down to its confirmed cause, written as `debug.md`          | `01-reproduce`, `02-debug`, `03-reflect-issue`, `04-report`                      |
| `10-batch`       | Execute independent tasks in parallel and summarize each agent's status and result | `01-batch`                                                            |

<!--extras-aidd-dev:start-->

**Hooks**

| Event | Matcher | Runs | Verdicts | Cases |
| --- | --- | --- | --- | --- |
| `SessionStart` | - | `hooks/artifacts.cjs` `start` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |
| `PostToolUse` | `Write\|Edit\|Bash\|Shell\|bash\|PowerShell` | `hooks/artifacts.cjs` `mark` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |
| `Stop` | - | `hooks/artifacts.cjs` `check` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |
| `SubagentStop` | - | `hooks/artifacts.cjs` `check` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |

<!--extras-aidd-dev:end-->

## 📋 aidd-pm

Product backlog artifacts, refinement, Product Briefs, Epics, User Stories, Tasks, Spikes, Defects, requirements, and specs.

| Skill                     | Role                                                       | Actions                          |
| ------------------------- | ---------------------------------------------------------- | -------------------------------- |
| `01-ticket-info`          | Retrieve and display ticket information                    | `01-ticket-info`                 |
| `02-user-stories`         | Slice, assess, and order User Stories                       | `01-frame` to `07-finalize`      |
| `03-prd`                  | Generate a structured Product Requirements Document        | `01-prd`                         |
| `04-spec`                 | Generate or refine a normalized project spec               | `01-build`, `02-refine`          |
| `05-spike`                | Record or investigate a decision-blocking uncertainty      | `01-create`, `02-investigate`, `03-conclude` |
| `06-product-brief`        | Produce a Product Brief before requirements                | `01-frame` to `05-finalize`      |
| `07-epic`                 | Frame and manage one outcome-based Epic                    | `01-shape`, `02-review`, `03-finalize` |
| `09-defect`               | Record and manage an observed product mismatch             | `01-capture`, `02-assess`, `03-finalize` |
| `10-task`                 | Record and manage bounded delivery work                    | `01-frame`, `02-review`, `03-finalize` |

<!--extras-aidd-pm:start-->

**Hooks**

| Event | Matcher | Runs | Verdicts | Cases |
| --- | --- | --- | --- | --- |
| `SessionStart` | - | `hooks/artifacts.cjs` `start` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |
| `PreToolUse` | `Write\|Edit` | `hooks/spec-lock.cjs` | `refuse` | `locked` |
| `PostToolUse` | `Write\|Edit\|Bash\|Shell\|bash\|PowerShell` | `hooks/artifacts.cjs` `mark` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |
| `Stop` | - | `hooks/artifacts.cjs` `check` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |

<!--extras-aidd-pm:end-->

## 🪞 aidd-refine

Meta-cognition: brainstorm, challenge, blind-spot scan, fact-check, conversation review, three amigos.

| Skill              | Role                                                        | Actions                                                                                       |
| ------------------ | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `01-brainstorm`    | Clarify a vague product or technical intent through natural discovery | `01-capture`, `02-probe`, `03-integrate`, `04-finalize` |
| `02-challenge`     | Attack an idea, a plan or finished work to find what breaks it | `01-challenge`                                                                                |
| `03-shadow-areas`  | Find what a written artifact leaves unsaid, as questions   | `01-scan`, `02-report`                                                                        |
| `04-fact-check`    | Verify factual claims against sources and cite them        | `01-identify-claims`, `02-verify`, `03-report`                                                |
| `05-review-conversation` | Review a finished conversation and attribute each cost to its owner | `01-read-conversation`, `02-recommend`, `03-target-edits` |
| `06-three-amigos`  | Judge whether an idea or a ticket is worth it, feasible and provable | `01-assess`, `02-reconcile` |

<!--extras-aidd-refine:start-->

**Hooks**

| Event | Matcher | Runs | Verdicts | Cases |
| --- | --- | --- | --- | --- |
| `SessionStart` | - | `hooks/artifacts.cjs` `start` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |
| `PostToolUse` | `Write\|Edit\|Bash\|Shell\|bash\|PowerShell` | `hooks/artifacts.cjs` `mark` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |
| `Stop` | - | `hooks/artifacts.cjs` `check` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |

<!--extras-aidd-refine:end-->

## 🌿 aidd-vcs

Version-control workflows: repo init, commit, pull/merge request, release tag, issue.

| Skill             | Role                                                                           | Actions                                 |
| ----------------- | ------------------------------------------------------------------------------ | --------------------------------------- |
| `00-repo-init`    | Initialize a repo: git init, default branch, bootstrap commit, optional remote | `01-init`, `02-publish`                 |
| `01-commit`       | Commit atomically; safely retry scoped hook fixes                              | `01-collect`, `02-message`, `03-commit` |
| `02-pull-request` | Create a draft pull or merge request                                           | `01-pull-request`                       |
| `03-release-tag`  | Cut a semver release with annotated tag and notes                              | `01-release-tag`                        |
| `04-issue-create` | Create an issue in the configured ticketing tool                               | `01-issue-create`                       |
| `05-resolve-conflict` | Resolve deterministic conflicts or approved choices | `01-resolve` |
| `06-answer-comments` | Pull request feedback comments, resolve settled threads, summarize pending decisions, and propose learnings | `01-answer-comments` |

## 🎼 aidd-orchestrator

Runs feature, bug and small-change delivery flows, refinement, and the product backlog.

| Skill            | Role                                                    | Protocols                   |
| ---------------- | ------------------------------------------------------- | --------------------------- |
| `01-sdlc` | Deliver a request end to end into a draft pull request, supervised or `--auto` | `frame`, `plan`, `deliver`, `assert`, `review`, `publish` |
| `02-backlog` | Sort, clean, prepare and order the whole backlog, written once approved | `collect`, `triage`, `refine`, `decide`, `apply`, `verify` |
| `03-fix-bug` | Diagnose a bug and fix it test first into a draft pull request | `frame`, `plan`, `deliver`, `assert`, `review`, `publish` |
| `04-small-change` | Deliver a small, clearly stated change into a draft pull request | `frame`, `deliver`, `assert`, `review`, `publish` |
| `05-pull-request-feedback` | Handle the feedback received on a pull request: fix the code, answer each comment | `collect`, `plan`, `deliver`, `assert`, `review`, `publish` |
| `06-refactor` | Pin a scope's behavior, refactor it on one axis, open a draft pull request | `frame`, `plan`, `pin`, `deliver`, `assert`, `review`, `publish` |
| `07-refine` | Take one idea, need, ticket or file from vague to ready, or drop it with its reason | `frame`, `clarify`, `decide`, `assess`, `write`, `check`, `save` |

<!--extras-aidd-orchestrator:start-->

**Agents**

| Agent | Role |
| --- | --- |
| `executor` | Implements assigned work within defined scope |
| `explorer` | Explores a codebase to answer scoped questions |
| `reviewer` | Reviews the quality and coherence of finished work |
| `validator` | Validates that delivered work satisfies the request and acceptance criteria |

**Hooks**

| Event | Matcher | Runs | Verdicts | Cases |
| --- | --- | --- | --- | --- |
| `SessionStart` | - | `hooks/artifacts.cjs` `start` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |
| `PostToolUse` | `Write\|Edit\|Bash\|Shell\|bash\|PowerShell` | `hooks/artifacts.cjs` `mark` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |
| `Stop` | - | `hooks/artifacts.cjs` `check` | `continue` | `fix` `finding` `broken` `broken-file` `template` `more` |

<!--extras-aidd-orchestrator:end-->

## 🎨 aidd-ui

UI / UX: lays the brand, tokens and components, maps journeys and wireframes, dresses screens, then reviews them in a showcase and publishes what you approve.

| Skill      | Role                                      | Actions    |
| ---------- | ----------------------------------------- | ---------- |
| `01-brand` | Write a project's brand, from its code or from scratch, or evolve it, by comparing directions | `01-prepare`, `02-propose`, `03-choose`, `04-conclude` |
| `02-foundations` | Lay the system and tokens, from nothing or from the code, and carry a token change through its impact and versions | `01-prepare`, `02-write`, `03-conclude` |
| `03-components` | Write components and assets, from nothing or from the code, and carry a component change through its impact and versions | `01-prepare`, `02-write`, `03-conclude` |
| `04-journeys` | Write a persona's journeys and the wireframe of each screen they cross | `01-prepare`, `02-write`, `03-conclude` |
| `05-screens` | Write a screen per wireframe by comparing variants | `01-prepare`, `02-propose`, `03-choose`, `04-conclude` |
| `06-review` | Review wireframes, screens and components in the showcase, then publish the OK ones | `01-prepare`, `02-propose`, `03-choose`, `04-write`, `05-conclude` |
| `07-handoff` | Write a task's `ui.md` from its validated screens: what the code must build and capture | `01-prepare`, `02-propose`, `03-conclude` |
| `08-audit` | List the gaps between a project's design and its UI code in a report, and fix none | `01-scan`, `02-report` |

<!--extras-aidd-ui:start-->

**Hooks**

| Event | Matcher | Runs | Verdicts | Cases |
| --- | --- | --- | --- | --- |
| `SessionStart` | - | `hooks/design-errors.cjs` | `continue` `inform` | `one-error` `errors` `error` `unasked` `unasked-review` |
| `PostToolUse` | `Write\|Edit\|Delete\|Bash\|Shell\|bash\|PowerShell` | `hooks/design-errors.cjs` | `continue` `inform` | `one-error` `errors` `error` `unasked` `unasked-review` |
| `Stop` | - | `hooks/design-errors.cjs` | `continue` `inform` | `one-error` `errors` `error` `unasked` `unasked-review` |

<!--extras-aidd-ui:end-->

## 📈 aidd-telemetry

🧪 **Beta.** Measurement: counts the tokens of Claude Code and Codex sessions, per person, session, model, agent, tool, day, repository, task and ticket, and keeps everything on your machine.

| Skill | Role | Actions |
| ----- | ---- | ------- |
| `00-init` | Opt in after consent, stop, set or remove an identity, forget | `start`, `identity`, `stop`, `forget` |
| `01-usage` | Answer what a period, a task or a ticket consumed | `frame`, `answer` |

<!--extras-aidd-telemetry:start-->

**Hooks**

| Event | Matcher | Runs | Verdicts | Cases |
| --- | --- | --- | --- | --- |
| `SessionStart` | - | `hooks/task.cjs` `remind` | `inform` | `no-task` |
| `SessionStart` | - | `hooks/ledger.cjs` `ingest` | - | - |

<!--extras-aidd-telemetry:end-->

## 🎬 aidd-qa

Locks a scenario scope from acceptance criteria, runs it against a reviewed candidate, and hands back a per-scenario verdict with recorded evidence. Browser only, for now.

| Skill               | Role                                                                 | Actions                                                              |
| ------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `01-acceptance-qa`  | Lock scenarios from acceptance criteria, run them, and report a verdict per scenario | `01-load-scope`, `02-prerequisites`, `03-prepare-run`, `04-run-scenarios` |
