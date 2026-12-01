---
objective: "`aidd setup` installs each tool at each scope through the delivery the person chose, from a derived catalog location, and switches between any two with no manual removal."
status: pending
---

# Plan: Setup chooses how the framework is delivered

Source: [spec.md](spec.md), issue #1165, the revised proposal, PRs A to C, host measurements (claude 2.1.333, codex 0.172.0, copilot 1.0.114, isolated homes), `origin/next`.

## Phases

| # | Phase | File | Depends on |
| --- | --- | --- | --- |
| 1 | PR D1. Delivery as profile data, the question, files delivery | [`phase-1.md`](./phase-1.md) | none |
| 2 | PR D2. Switches with confirmation; codex project as files only | [`phase-2.md`](./phase-2.md) | 1 |
| 3 | PR D3. Hosted catalog: follow the stable branch, pin a release, adopt | [`phase-3.md`](./phase-3.md) | 2 |
| 4 | PR D4. Guides, memory and the CLI skill | [`phase-4.md`](./phase-4.md) | 3 |

## External sources

| URL | What it settled |
| --- | --- |
| https://code.claude.com/docs/en/plugins/host-marketplace | Git catalogs, `#ref`, two-step update (read for PR B) |
| https://developers.openai.com/plugins/build/plugins | codex Git catalogs, `--ref`, no project marketplace (read for PR B) |
| https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-plugin-reference | copilot catalog commands (read for PR B) |

## Impact

| Category | Verdict and evidence | Handled in |
| --- | --- | --- |
| Runtime | `git` and the host binary only; hosted refs read anonymously (`git ls-remote`, measured for PR A) | 3 |
| Regression | `placementModeOf` becomes per delivery; legacy entries read as today's delivery; e2e and `translate-install.golden` stay green | 1 |
| Regression | codex project installs stop registering machine-wide (`codex.ts` has no `scopeArgs`; measured leak into `~/.codex/config.toml`) | 2 |
| Regression | source proof, drift and reclaim assume a local path (`proveAddedSource`, `followsRequestedSource`, copilot `Local:` rows, doctor's version segment); each gains a Git branch | 3 |
| Architecture | no new edge; new files in subfolders under the folder cap; `pnpm test:arch` per phase | 1, 2, 3 |
| Documentation | INSTALL, COMPATIBILITY, `cli/README.md`, CLI memory, glossaries, `working-on-cli` pages | 4 |

## Rules

| Rule | Why it applies |
| --- | --- |
| `.claude/skills/working-on-cli` | layers, ports by shape, folder cap 10, contract suites, plants, frozen goldens |
| `aidd_docs/memory/coding-assertions.md` | test first and red; each guard with its mutation |
| `aidd_docs/memory/internal/cli/decisions/manifest-reads-v9-and-splits-v8.md` | D1 adds one optional manifest field: its own decision |
| `aidd_docs/memory/internal/cli/decisions/framework-source-is-machine-scope.md`, `marketplace-identity-is-name-plus-plugins.md`, `clean-drives-the-host-cli.md` | one machine source, the name guard and clean's order extend to Git sources |
| `.claude/rules/04-tooling/4-cli-test-cleanup.md` | a measurement opening a host session deletes its chat |

## Decisions

| Decision | Why |
| --- | --- |
| Routes per scope are profile data: files route in tools (flat placement, user files folder), marketplace route in host-registration (scope arguments); one pure rule in `installation/contract/setup/` turns routes and facts into options, fed by orchestration | no tool list in code, no new edge |
| Each tool entry records `delivery` (`files` or `marketplace`), optional; absent reads as today's | records alone cannot tell files with no plugin from a missing binary |
| The location is read from the registration's provenance, a new kind `{ kind: "git", url, ref }`; never recorded as intent | the host already holds the fact; an older CLI reads it as legacy, which adoption re-proves |
| Default hosted mode follows the stable branch `<tool>` (`url#<tool>`, codex `--ref <tool>`); an explicit `--release` pins `<tool>-vX.Y.Z` | branch tracking updates in place with options kept (measured claude, 2 runs); a pin is a deliberate choice |
| A pin change, and every switch, removes first: all three hosts refuse a re-add at another ref (measured) | the CLI does the remove, never the person |
| Plugin options are read before a remove and passed back with `plugin install --config` (measured claude, 2 runs); sensitive options and codex/copilot options are a written limit | remove erases claude's `pluginConfigs` |
| One machine source per host: a project route uses the machine's location or is refused | claude refuses a project or local add from another source (measured) |
| Hosted remote URL is a distribution constant, overridable by `AIDD_HOSTED_CATALOG_REMOTE`; this supersedes PR C's "no distribution URL in the CLI" for reading only | a consumer must know where to read |
| The switch confirmation is asked whenever stdout is a terminal and `--yes` is absent | flow E prompts on a flagged run, which `isInteractiveRun` reads as scripted |
| No team-shared project marketplace | a fresh clone gets nothing headless on claude (`marketplace list` empty, install "not found in marketplace") or copilot (listed only in a trusted folder, never installed); options go to user settings |

**Merge order.** Each phase is one PR to `next`.

| Must merge first | Why | Needed by |
| --- | --- | --- |
| #1468 setup summary per host | the per-tool line | 1 |
| #1471 upgrade fix (`fix/upgrade-moves-installed-plugins`) | update verbs, `plugin-outdated` drift, `--release` component-tag refusal | 1, 3 |
| #1469 doctor stale build | edits `native-catalog-proof.ts` and `check-marketplace-source.use-case.ts` | 3 |
| #1465 host verification | `unattendedGitCatalog`, `addGitMarketplace`, list parser `version`, Git recordings | 3 |
| #1467 into #1462, then #1462 | git runner, `catalog-refs.ts`, `CatalogSession.readRefs` | 3 |
| PR C and its first release | catalogs named `aidd-framework`; the floor release | 3 |

- #1465 and #1471 rewrite `claude-2.1.333/observations.json` with disjoint steps: the second to merge re-records; D3's recording starts from their union.

**Measured host facts relied on.**

| Fact | Consequence |
| --- | --- |
| Re-add at another ref refused, exit 1, all three hosts | pin change and switches remove first |
| claude: following `#stable`, `marketplace update` + `plugin update` → 1.0.0 to 1.1.0, `pluginConfigs` unchanged | default mode updates in place |
| claude: remove erases `pluginConfigs`; reinstall with `--config key=value` restores them | options carried across a remove |
| codex: a local registration re-added from Git is silently repointed, plugin kept at its old version | adoption runs the update step after |
| codex and copilot `marketplace list --json` omit the ref; codex `config.toml` and copilot `settings.json` hold it | ref read from the host's file |
| copilot list rows read `URL: <url>` and `GitHub: <owner/repo>` | parser takes both |
| codex marketplace remove leaves `[plugins."p@…"] enabled = true` | refs removed before the marketplace |
| claude `--scope local` writes `.claude/settings.local.json` and git-ignores it itself (global ignore entry) | "this machine only" commits nothing |
| copilot help: personal skills and agents in `~/.copilot`; claude docs: `~/.claude/skills`, `~/.claude/agents` | user files routes |
| codex legacy registration plus project skills: each skill listed twice (`codex debug prompt-input`) | the codex warning in D2 |

**Open points still unmeasured.** Isolated homes, PR B's smart-HTTP catalog (`cli/scripts/host-git-catalog.mjs`) with a `stable` branch and tags `v1.0.0`, `v1.1.0`.

| # | Point | How to measure | Blocks |
| --- | --- | --- | --- |
| 1 | codex and copilot following a branch: does `marketplace upgrade`/`update` then the #1471 update verb move `p` to 1.1.0? | add at `#stable`/`--ref stable`, install, advance `stable`, update, `plugin list --json` | 3 |
| 2 | sensitive claude options (`sensitive: true` in `userConfig`): readable before remove, restorable with `--config`? | plugin with one sensitive option; read `settings.json` and the keychain entry before and after the pinned switch | 3 |
| 3 | an older CLI re-saving a manifest with `delivery` and a Git provenance | previous published CLI `aidd sync --global` on such a manifest; diff | 1, 3 |
| 4 | first hosted release (floor) and whether a pinned unverified tag is accepted | settled with PR C's maintainer once C publishes | 3 |
