---
objective: "`aidd marketplace publish` tags, verifies with the real host and advances each qualifying tool's catalog at release, and the root publication scripts are gone."
status: pending
---

# Plan: Marketplace publication in the CLI

Source: [spec.md](spec.md), issue #1165, host spike (claude 2.1.332, codex 0.172.0, copilot 1.0.114, cursor-agent 2026.11.17, kimi 0.42.0, opencode 1.19.3, kilo 7.7.5; evidence under Decisions).

## Phases

| # | Phase | File | Depends on |
| --- | --- | --- | --- |
| 1 | PR B. Hosts add a Git catalog at a ref and prove an install in a profile of their own | [`phase-1.md`](./phase-1.md) | none |
| 2 | PR A. Distribution publishes a catalog to a version tag and advances its stable branch | [`phase-2.md`](./phase-2.md) | none |
| 3 | PR C. `aidd marketplace publish` composes build, tag, verify and advance per tool | [`phase-3.md`](./phase-3.md) | 1, 2 |
| 4 | PR C. The release and its rehearsal call the CLI; the root scripts are deleted | [`phase-4.md`](./phase-4.md) | 3 |
| 5 | PR C. Guides, memory and the CLI skill say what ships | [`phase-5.md`](./phase-5.md) | 4 |

## External sources

| URL | What it settled |
| --- | --- |
| https://code.claude.com/docs/en/plugins/host-marketplace | Claude Code Git catalogs, `#ref` pinning, two-step update |
| https://developers.openai.com/plugins/build/plugins | Codex Git-backed catalogs and `--ref` |
| https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-plugin-reference | Copilot catalog commands |
| https://cursor.com/docs/plugins | Cursor registry is account side; team import |
| https://moonshotai.github.io/kimi-code/llms-full.txt | Kimi plugins are TUI slash commands, own catalog format |

## Impact

| Category | Verdict and evidence | Handled in |
| --- | --- | --- |
| Runtime | Pushing needs the `aidd-bot` App token with Contents write on `ai-driven-dev/marketplaces` (reach check passed, `run.md` Run 4). Real host binaries are needed in the release job and the rehearsal only. Publication stays gated by `vars.AIDD_PUBLISH_MARKETPLACES`. | 4 |
| Regression | `HostCliAdapter` and the plugin list parsers are shared with `setup`, `sync`, `clean` and `doctor`: the shared `HostActions` port is not widened; the adapter gains members a narrow verification port reads by shape, and the parsers an optional `version` (to prove: phase 1 task 1 baseline, `host-actions.contract`, `host-behavior.contract`, the e2e suite). Translate is unchanged. Tool-support golden and the COMPATIBILITY column change on purpose. Risk medium. | 1, 4 |
| Regression | Hosted Claude Code catalog renames `aidd-marketplace` to `aidd-framework`; a host holding the local `aidd-framework` refuses the hosted one and the reverse. | 5 |
| Architecture | Publication moves from root `scripts/` into the CLI: rules in `distribution/domain/publish/`, a new `CatalogRemote` port with a git adapter, verification in `host-registration`, composition in two orchestration use cases (`PublishMarketplaces` selects and collects, `PublishToolCatalog` runs one tool). No new inter-context edge intended: orchestration reaches each context through `application/` and `contract/`, the build through its own port (to prove: `pnpm test:arch` in phase 3). | 1, 2, 3 |
| Documentation | INSTALL, COMPATIBILITY (generated), MAINTAINERS, SUBAGENTS, eight plugin READMEs, deployment memory, CLI internal memory, the `working-on-cli` context pages, three glossaries. | 5 |

## Rules

| Rule | Why it applies |
| --- | --- |
| `.claude/skills/working-on-cli` (actions `command`, `domain`, `failure`, `test`, `tool`) | every CLI change: layers, ports, folder cap 10, contract suites, plants |
| `aidd_docs/memory/coding-assertions.md` | test first and red, a guard ships with the mutation that proves it, scripted edits read back |
| `aidd_docs/memory/internal/cli/testing.md` | no real host binary in a test; temp dirs `aidd-<thing>-`; fixtures read-only |
| `aidd_docs/memory/internal/cli/architecture.md`, Gotchas | strip `GIT_*` before reading a repository; the host profile's environment is an allow-list and the rehearsal redirect is an explicit argument |
| Use-case shape: at most 5 constructor dependencies (`cli/tests/architecture/use-case-shape.ts`, `MAX_CONSTRUCTOR_DEPENDENCIES`) | splits the publish scenario in two |
| `aidd_docs/memory/vcs.md` | branch `feat/…`, PR to `next` |
| `.claude/rules/01-standards/2-tracker-ids.md` | no ticket id or date in code, comments, tests or docs |

## Decisions

| Decision | Why |
| --- | --- |
| Publication is `aidd marketplace publish`, in the CLI | distribution already owns marketplaces, refs, release versions and git; workflows keep provisioning only |
| Hosted catalog name is `aidd-framework` for every tool, refused otherwise, never renamed | hosts name a registration from its catalog: one name means one plugin id per host and channels that cannot coexist silently |
| A tool qualifies when its profile declares the "unattended Git catalog" capability (a ref syntax its binary takes without login) and a marketplace build | replaces `notHosted`; kimi (no shell command), cursor (needs login, spike: `Authentication required`) and antigravity (no CLI) declare none, so no list to keep |
| Ref syntax and the isolated-home variables are fields of `NativeActivationSpec` (`host-registration/contract/native-registration-spec.ts`), declared in `composition/tool-profiles/*.ts`; behaviour stays in `host-registration` | that is where native host data already lives; `tools/domain/native-registration/`, named by the tools context page, does not exist |
| One release job, one CLI run, per-tool report-and-continue; exit 1 when any tool failed | no tool list in the workflow; the failed tool is named in the job log and the recap line; replay is idempotent, so no `--tool` |
| `PublishMarketplaces` (deps: `ToolCatalog`, `PublishToolCatalog`) selects the qualifying tools and collects `{ scope, error }`; `PublishToolCatalog` (deps: `MarketplaceBuild`, `createStagingDirectory`, `TagCatalogRelease`, `VerifyCatalogInstall`, `AdvanceStableCatalog`) runs build, tag, verify, advance for one tool | the 5-dependency cap; one class decides order, the other isolation |
| Rebuild through translate at the release tag, never unzip the release asset | one build path for local and hosted catalogs; written limit: byte identity with the attached ZIP is not checked |
| `--remote` is required; the CLI holds no distribution URL. The rehearsal creates the throwaway bare repository and passes `--remote` plus `--redirect <bare path>`; the CLI applies the redirect to its own push and to the host profiles | one owner of the throwaway remote (the workflow), no git I/O outside infrastructure |
| Plugin versions to expect are read by `TagCatalogRelease` from the built catalog's plugin manifests in staging | distribution owns catalogs; translate stays unchanged |
| A pushed tag whose verification failed stays; the run reports it "tagged, not verified", and INSTALL and MAINTAINERS say a tag can exist unverified | immutable tags; the stable branch is the verified channel |
| Delivery: PR A = phase 2, PR B = phase 1, PR C = phases 3, 4, 5 and reuses #1345; merged in that order, each targeting `next` | A and B touch no workflow and run no host binary in CI; C couples the workflow switch, the script deletion, the catalog rename and `AIDD_PUBLISH_MARKETPLACES` |
| Push credentials come from the ambient git configuration (`gh auth setup-git`); only tests isolate git config | the App token is a CI concern; the adapter sets commit identity and `commit.gpgsign=false` itself |
| Host client pins move to `.github/marketplace-clients/package.json`, with a Dependabot entry. The rehearsal becomes a required check in `.github/rulesets/next.json` and `main.json`; it runs on every pull request and its job passes without host work when no rehearsed path changed, so a required check never waits on a skipped workflow | maintainer decision: a client bump merges only after the real hosts rehearsed it, and `dependabot-auto-merge.yml` stays unchanged |
| PR A: `CatalogRemote.session(remote, work)` owns one scratch repository per use-case execution, removed in `finally` | a session cannot be shared or left open, whatever the wiring |
| PR A: the caller names the catalog format (`typed-source`, `plugin-root`, `local-source`); distribution holds no host path | phase 3 maps each tool to its format from the profiles, never from a literal |
| PR A: an advance whose release parent is not the served stable tip is refused as built on an older history; the race error is kept for a tip that moved between read and push | an out-of-order release is never told to retry |
| PR A: `GIT_*` is stripped in the distribution composition with telemetry's helper, and the git adapter requires its environment | `composition/` allows one module per context, so the helper stays in telemetry |
| PR A: request and result types stay beside the use cases | phase 3 moves them to `contract/publish/` once an orchestration use case imports them |

**Spike evidence.** Each fact measured in an isolated profile (`env -i`, relocated homes).

| Fact | Hosts | Consequence |
| --- | --- | --- |
| Registration name comes from the catalog's `name`, never from the user | claude, codex, copilot | hosted catalog must be named `aidd-framework` |
| Same name with another URL or ref is refused, exit 1 | claude, codex, copilot | switching channel or ref is remove then add |
| Ref syntax: `url#ref` (claude, copilot, undocumented in copilot help), `--ref <ref>` (codex), `--git-ref <ref>` (cursor-agent) | all with a CLI | ref syntax is profile data |
| `file://` rejected by claude; dumb HTTP rejected; smart HTTP on 127.0.0.1 accepted | claude | recordings need a smart-HTTP server |
| Ambient `CLAUDE_CODE_PLUGIN_DIRS` leaks plugins into `plugin list` | claude | the verification profile drops it |
| Codex `marketplace remove` leaves plugins and cache; copilot needs `--force` with plugins installed | codex, copilot | verification never reuses a profile |
| cursor-agent: every marketplace verb answers `Authentication required` | cursor | not hosted |
| kimi: no shell plugin command; opencode/kilo: `plugin <npm module>` only | kimi, opencode, kilo | not hosted |
| Recorded `plugin list --json` rows carry `version` | claude, codex, copilot (`cli/tests/fixtures/hosts/*/observations.json`) | the installed version is readable without a new host call |
| The live `codex` and `copilot` branches already serve `aidd-framework`; `claude` serves `aidd-marketplace` (`git ls-remote` and spike) | distribution repository | only the Claude Code branch changes name |
| `git ls-remote https://github.com/ai-driven-dev/marketplaces.git` answers with no credential | anyone | an isolated profile can fetch the tags without a token |
| `aidd-marketplace` appears in no doc on `main` (`git show origin/main:docs/INSTALL.md`, 0 matches) | docs | the rename reaches no released guide |
| The previous dry run, with a `url.<file>.insteadOf` redirect in `GIT_CONFIG_*`, passed for the three hosts (`run.md`, Run 4) | claude, codex, copilot | the rehearsal can redirect the hosts' git to a throwaway remote |

**Open points to verify.** Nothing below is proven by the spike or the code.

| Point | How to verify |
| --- | --- |
| Claude Code behaviour when a registration named `aidd-marketplace` refetches a branch whose catalog is now `aidd-framework` | Measured (claude 2.1.333, isolated home): the registration keeps the name `aidd-marketplace`, `marketplace update` and `plugin update` move `p` to the new version. A later `aidd setup` would add a second registration `aidd-framework` beside it, so phase 3 or deliverable 2 must recognise our URL under the old name |
| Whether remove then add of `aidd-framework` from the other channel keeps `enabledPlugins` and plugin settings, per host | Measured: claude's remove uninstalls the plugins and deletes their options, secrets and data; copilot's remove uninstalls them; codex keeps the plugin at its cached version. No host reinstalls on add. A channel switch is remove, add, reinstall, and claude loses plugin options |
| What `aidd setup` does today when the host already holds the hosted `aidd-framework` | Measured (`setup --global --source local`): claude refuses (`already registered from a different catalog`, exit 1); codex and copilot warn `host source unproven; reconcile manually` and leave the registration; the summary still prints `Installed for every project` although nothing of the framework was installed on those hosts |
| Each host honours `GIT_CONFIG_COUNT/KEY/VALUE` insteadOf on the pinned versions | the rehearsal workflow itself, first run on the pull request; fallback if one does not: the rehearsal serves the throwaway remote over smart HTTP on 127.0.0.1 (spike-proven for the three hosts) |
| `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `COPILOT_HOME`, `HOME`, `XDG_*`, `USERPROFILE` relocate all host state on the pinned versions, including copilot's macOS `~/Library` cache | recorder run with an empty real home, then list the real home for changes |
| Every built plugin manifest carries the version the host lists | phase 2 `TagCatalogRelease` test over a build of the repository; Run 1 matched `aidd-context` 2.11.0 only |
| Copilot `url#ref` keeps working although its help does not document it | the recorded fixture and each rehearsal |
| Existing users of the hosted `claude` branch | count is unknown: no telemetry; document the switch either way |

**Deliverable 2 (next issue).** Setup offers marketplace or files per tool and per scope. It starts by mapping every setup sequence (first install, rerun, channel switch, scope change, missing binary, partial failure) and what each one shows on screen, reviewed with the maintainer before any design; outline and shadow areas still open.

| Outline | Shadow area still open |
| --- | --- |
| Setup asks per tool and scope "Marketplace (recommended) / Files", the best one prechecked | per-scope support is unproven: codex has no scope flag; copilot project scope is declarative only and needs a session; claude `--scope local` gitignore not proven |
| Catalog location derived: public URL at the release tag when the source is a release and the tool has a hosted catalog, else the local build; `--catalog local` overrides | a non-release source (branch, local checkout) with marketplace mode |
| Profiles declare per-scope marketplace support | cursor account-side registry; kimi TUI only |
| Registration proof models a URL source | `proveAddedSource` realpaths a local path and expects `sourceType` local; copilot's list parser proves only `Local:` rows; reclaim and drift parse a cache path; `catalog-source-guard` reads a local `marketplace.json`; `builtIdentityOf` reads the built dir; claude `sourceCheckVerb` unproven |
| Migration of existing local registrations to the hosted one | remove then add loses or keeps settings (open point above); codex remove orphans plugins; copilot remove needs `--force` and uninstalls |
| Update path per host | claude needs `marketplace update` then `plugin update`; codex `marketplace upgrade` also refreshes plugins; copilot `plugin update` refetches alone |
