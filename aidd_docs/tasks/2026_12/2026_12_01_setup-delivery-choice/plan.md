---
objective: "`aidd setup` installs each tool at each scope through the delivery the person chose, from a derived catalog location, and switches cleanly between any two of them."
status: pending
---

# Plan: Setup chooses how the framework is delivered

Source: [spec.md](spec.md), issue #1165 deliverable 2, the approved per-tool and per-scope proposal, the marketplace distribution task (PRs A, B, C) and its measured host facts, a read of `setup`, `sync`, `doctor` and `clean` on `origin/next` at `87982e938`.

## Phases

| # | Phase | File | Depends on |
| --- | --- | --- | --- |
| 1 | PR D1. Each tool declares its delivery routes per scope, and each scope records its delivery | [`phase-1.md`](./phase-1.md) | none |
| 2 | PR D2. Files delivery for the hosts with a plugin CLI, the `--delivery` flag and the question | [`phase-2.md`](./phase-2.md) | 1 |
| 3 | PR D3. Switching delivery, its confirmation, and codex project installs as files only | [`phase-3.md`](./phase-3.md) | 2 |
| 4 | PR D4. The hosted catalog at user scope: derived, registered, adopted, switched | [`phase-4.md`](./phase-4.md) | 3 |
| 5 | PR D5. A hosted registration follows new releases, and sync, doctor and clean read it | [`phase-5.md`](./phase-5.md) | 4 |
| 6 | PR D6. A project marketplace shared with the team, for claude and copilot | [`phase-6.md`](./phase-6.md) | 5 |
| 7 | PR D7. Guides, memory and the CLI skill say what setup offers | [`phase-7.md`](./phase-7.md) | 6 |

## External sources

| URL | What it settled |
| --- | --- |
| https://code.claude.com/docs/en/plugins/host-marketplace | Claude Code Git catalogs, `#ref` pinning, two-step update (read for PR B; re-read in phase 4 task 1) |
| https://code.claude.com/docs/en/settings | `extraKnownMarketplaces` and `enabledPlugins` in project settings, the files `--scope project` and `--scope local` write (re-read in phase 6 task 1) |
| https://developers.openai.com/plugins/build/plugins | Codex Git-backed catalogs, `--ref`, no project marketplace (read for PR B) |
| https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-plugin-reference | Copilot catalog commands; repository `settings.json` declarations (read for PR B; re-read in phase 6 task 1) |

## Impact

| Category | Verdict and evidence | Handled in |
| --- | --- | --- |
| Runtime | Hosted delivery needs `git` (already required) and the host binary on `PATH`; the hosted catalog is read anonymously (`git ls-remote` answers with no credential, measured for PR A). No token, no new package. | 4 |
| Regression | `placementModeOf` is a static per-tool answer read by `PlacePlugin`, `RematerializePlugin` and `ResolveAddedPluginSource`; it becomes per delivery. Proven by the e2e suite and `translate-install.golden` staying green with every legacy entry read as today's delivery. | 1, 2 |
| Regression | Codex project installs stop registering machine-wide (`codex.ts` declares no `scopeArgs`, so `marketplace add` writes `~/.codex/config.toml`; measured). Existing projects are switched once, with their claim dropped and the registration kept. | 3 |
| Regression | `SyncToolSettingsFiles.evictMarketplaces` strips `extraKnownMarketplaces` from committed settings on every sync, and `sharedMarketplaceKey` returns null for a Git source: both change for a hosted entry only. | 6 |
| Regression | Source proof, drift and reclaim assume a local path: `proveAddedSource`, `followsRequestedSource` (`sourceType` local), copilot's `Local:` rows, `catalog-source-guard` reading a local `marketplace.json`, doctor reading the version segment of the built path. Each gains a Git branch; the local branch is unchanged. | 4, 5 |
| Architecture | No new inter-context edge. The matrix rule takes a narrow input it declares itself, received by shape (installation never imports host-registration). Orchestration composes; distribution derives the location; host-registration drives the host and proves the Git source; tools declares the files route. To prove: `pnpm test:arch` in each phase. | 1 to 6 |
| Architecture | Folder caps counted on `next` plus the dependencies: distribution `contract/`, `application/` and `infrastructure/` hold 10, `orchestration/setup/` 9, `orchestration/sync/settings/` 10, `installation/application/plugin/add/` 10, `tools/domain/sections/` 10, host-registration `contract/` 10 once #1465 lands. New files go in subfolders named in each phase. | 1 to 6 |
| Documentation | INSTALL, COMPATIBILITY (generated), `cli/README.md`, CLI memory (`commands.md`, `host-registration.md`, `distribution.md`, a new decision), four glossaries, the `working-on-cli` context pages. | 7 |

## Rules

| Rule | Why it applies |
| --- | --- |
| `.claude/skills/working-on-cli` (actions `command`, `domain`, `failure`, `test`, `tool`) | layers, ports by shape, folder cap 10, contract suites, plants, frozen goldens |
| `aidd_docs/memory/coding-assertions.md` | test first and red; a guard ships with the mutation that proves it; scripted edits read back; no code for an input never observed |
| `aidd_docs/memory/internal/cli/testing.md` | no real host binary in a test; temp dirs `aidd-<thing>-`; fixtures read-only; never `setup` at the repository root |
| `aidd_docs/memory/internal/cli/decisions/manifest-reads-v9-and-splits-v8.md` | a manifest format change needs its own decision: phase 1 adds one optional field |
| `aidd_docs/memory/internal/cli/decisions/marketplace-identity-is-name-plus-plugins.md`, `framework-source-is-machine-scope.md`, `clean-drives-the-host-cli.md`, `plugin-enablement-carries-its-scope.md` | the guard, the shared user registration, its claims, and the scope a plugin is removed at all extend to the hosted source |
| Use-case shape: at most 5 constructor dependencies (`cli/tests/architecture/use-case-shape.ts`) | splits the switch and the hosted registration into collaborators |
| A tool id appears only in its profile (`tool-addition-cost.arch.test.ts`) | every cell of the matrix is profile data, never a branch on a tool id |
| `.claude/rules/04-tooling/4-cli-test-cleanup.md` | a measurement that opens a host session deletes its chat afterwards |
| `aidd_docs/memory/vcs.md` | branch `feat/…`, PR to `next` |

## Decisions

| Decision | Why |
| --- | --- |
| The routes a tool offers per scope are profile data: the files route is a tools declaration (a flat placement and a user files folder), the marketplace route is a host-registration declaration (CLI scope arguments, a shared-project route, whether the route accepts a local build) | no tool list in code; a new host adds a profile, never a branch |
| The rule that turns routes and facts (binary on `PATH`, hosted release verified, what the scope already has) into offered options and a preselection is one pure function in `installation/contract/setup/`, beside `setup-request-rules.model.ts`, over an input type it declares | installation owns what installs; orchestration feeds it from tools and host-registration, so no edge is added |
| The delivery is recorded on each tool entry of the scope's manifest (`delivery`: `files`, `marketplace` or `shared-marketplace`), optional; an absent field reads as today's behaviour (plugin CLI: `marketplace`; otherwise `files`). The catalog location is not recorded as intent: it is read from the registration record's provenance | records alone cannot tell files with no plugin from a host whose binary was missing; the location already has a fact to read |
| The hosted location is distribution's: the official repository at a `vX.Y.Z` release, a release at or after the first hosted one, and the tag `<tool>-vX.Y.Z` on the stable tip of `<tool>` (PR A's `catalog-refs.ts` and `CatalogSession.readRefs`) | one owner of catalogs and refs; the stable branch is the verified channel |
| Setup holds the hosted remote URL as a distribution constant, overridable by `AIDD_HOSTED_CATALOG_REMOTE` (wired like `AIDD_SELF_UPDATE_NPM_BASE`). This supersedes, for reading only, PR C's "the CLI holds no distribution URL", which stays true for publishing | a consumer has to know where to read; publishing still names its remote |
| A Git source is a third provenance kind of a native registration, `{ kind: "git", url, ref }`, read from the host's own registry or list. An older CLI reads it as absent, which is a legacy record whose ownership the adopt path proves again | no manifest version bump; nothing is inferred from the name |
| A switch is an orchestration use case that plans from the recorded delivery and the requested one, asks the cost through the `Prompter`, then withdraws through `WithdrawFromHost` or the existing file removal; setup then installs as a first install with the scope's previous plugin list. The cost is host data (`removalErasesPluginOptions` on claude, `removalKeepsInstalledPlugins` on codex) | the host verbs are already declared; one place decides the order |
| One `aidd-framework` source per host per machine, as today (`register-framework-marketplace.use-case.ts` saves the framework entry at user scope even from a project run; claude's `--scope local` is the plugins' enablement, not the registration). A project scope follows the machine's location for that host or is refused for that tool | claude and copilot key a registration by name machine-wide; two scopes asking two locations would repoint each other |
| The switch confirmation is asked whenever stdout is a terminal and `--yes` is absent, even on a flagged run; without a terminal and without `--yes` it is refused | flow E shows the question on `--global --ide claude --catalog local`, which `isInteractiveRun` reads as scripted |

**Delivery and merge order.** Each phase is one PR to `next`, merged in table order.

| Must merge first | Why phase D needs it | Needed by |
| --- | --- | --- |
| #1468 setup summary per host | the one-line-per-tool summary flows A and H extend | 2 |
| `fix/upgrade-moves-installed-plugins` (local branch, not pushed, no PR yet) | plugins updated on sync and setup, `plugin-outdated` in doctor, the component-tag refusal of `--release`: flow B relies on all three | 2 |
| #1469 doctor stale build | edits `native-catalog-proof.ts` and `check-marketplace-source.use-case.ts`, which phases 4 and 5 extend | 4 |
| #1465 host verification | `unattendedGitCatalog` (ref syntax per host), `addGitMarketplace`, `GitCatalogSource`, the list parsers' `version`, the Git recordings | 1 (capability), 4 |
| #1467 into #1462, then #1462 | the one git runner, `catalog-refs.ts`, `CatalogSession.readRefs` | 4 |
| PR C and its first release | hosted catalogs named `aidd-framework`, verified tags; the first hosted release is the floor phase 4 holds | 4 (hosted default on) |

- #1465 and the upgrade branch each rewrite `cli/tests/fixtures/hosts/claude-2.1.333/observations.json` with disjoint steps, and only #1465 records codex and copilot Git steps and deletes `claude-2.1.330`. The second to merge re-records; phase 4's recording starts from the union.
- Phases 1 to 3 need no hosted catalog and can merge before PR C. Phases 2 and 3 land before the same weekly promotion: phase 2 ships a refusal of a delivery change that phase 3 deletes.
- Phase 4 waits for PR C's first release: the floor it holds is that release's version, known only once published.

**Measured, and relied on.** From the PR A/B spike and recordings (claude 2.1.333, codex 0.172.0, copilot 1.0.114, isolated homes).

| Fact | Consequence |
| --- | --- |
| A host names a registration from the catalog's `name` | one name, `aidd-framework`, on every channel |
| claude repoints a same-named local directory silently and keeps installed plugins (recording `add-second-source`) | the conflict guard stays; a Git re-add is open point 1 |
| Remove: claude uninstalls plugins and deletes their options, secrets and data; codex keeps the plugin at its cached version; copilot uninstalls and needs `--force` with plugins installed. No host reinstalls on add | the switch reinstalls explicitly; only claude's switch is costly |
| After a Git add, each host's registry names `url` and `ref`: claude `known_marketplaces.json` `source`, codex `config.toml` `source_type = "git"`, copilot `settings.json` `extraKnownMarketplaces` | the Git provenance can be read without a new host call on claude; codex and copilot prove through their list (open point 4) |
| Ref syntax: `url#ref` (claude, copilot), `--ref` (codex) | profile data from #1465 |
| `setup --global` with the hosted `aidd-framework` present: claude refuses (exit 1), codex and copilot warn "host source unproven" and leave it, summary claims success | flow C target |
| A codex project setup registers the catalog in `~/.codex/config.toml` and writes `.codex/config.toml` in the project | decision 6 of the proposal |

**Open points to measure before code.** Each blocks the phase named; each run uses an isolated home with `HOME`, `XDG_*`, `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `COPILOT_HOME` and `COPILOT_CACHE_HOME` relocated, and PR B's smart-HTTP catalog (`cli/scripts/host-git-catalog.mjs`) serving tags `v1.0.0` and `v1.1.0` of a catalog named `mk-one` with plugin `p`.

| # | Point | How to measure | Blocks |
| --- | --- | --- | --- |
| 1 | Re-adding the same name at another tag: repoint or refuse, per host; claude keeps plugins and options? | add `#v1.0.0`, install `p` with one option set (claude: a `userConfig` entry), add `#v1.1.0`; read exit status, registry, `plugin list --json`, the option | 5 |
| 2 | Adding a Git URL over a same-named local directory registration, per host | add `<markets>/a`, then add the URL at `v1.0.0`; exit status, registry | 4 |
| 3 | Removing a Git registration with plugins installed, per host | the PR A/B measurement replayed on a Git source, with copilot with and without `--force` | 4 |
| 4 | `plugin marketplace list --json` rows for a Git source on codex and copilot | list after the Git add; copilot's parser reads only `Local:` rows today | 4 |
| 5 | What claude `--scope project` writes: add at `v1.0.0` and install `p` in a `git init` project; content and formatting of `.claude/settings.json`, whether `known_marketplaces.json` lists it; a fresh clone's first session (trust prompt, auto-install) | recorder captures project files; the session check by hand, chat deleted after | 6 |
| 6 | Whether claude's `--scope local` file is ignored by git | `git status --porcelain` and `git check-ignore .claude/settings.local.json` after `--scope local` in a `git init` project | 6 |
| 7 | Whether copilot honours a Git `extraKnownMarketplaces` and `enabledPlugins` in `.github/copilot/settings.json` headless (`copilot plugin list --json` from the project) or only in a session | both, chat deleted after | 6 |
| 8 | Whether claude reads `~/.claude/skills`, `~/.claude/agents` and copilot `~/.copilot/skills`, `~/.copilot/agents` written as files | one headless prompt per host listing its skills and agents, chat deleted after; or the host's own docs | 2 |
| 9 | The verified-tag rule and the floor release, settled with PR C's maintainer | read PR C's advance rule; the floor is C's first published release | 4 |
| 10 | An older CLI re-saving a manifest that holds `delivery` and a Git provenance | run the previous published CLI's `aidd sync --global` on such a manifest; diff the record | 1, 4 |
| 11 | Codex with a legacy machine-wide registration and project files: duplicated skills? | one codex session in such a project listing its skills, chat deleted after | 3 |
| 12 | One name across scopes: claude user registration from source A, then `--scope project` (and `--scope local`) from source B; copilot user registration at tag X while `.github/copilot/settings.json` declares tag Y | recorder steps in a `git init` project; registry, `plugin list --json` and the project file after each step | 4, 6 |
