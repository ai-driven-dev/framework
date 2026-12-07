---
objective: "Each release also publishes a Claude Code and a Codex catalog whose agents carry their tier's model; `aidd setup` registers it for a preset and switches a host between it and its local build, and builds locally for tier overrides."
status: pending
---

# Plan: Marketplace model variants

Source: [spec.md](spec.md), host probes (claude 2.1.337, codex 0.172.0, copilot 1.0.114; evidence under Decisions).

## Phases

| # | Phase | File | Depends on |
| --- | --- | --- | --- |
| 1 | PR 1. Tiers name a Claude alias; a profile declares its hosted model variant | [`phase-1.md`](./phase-1.md) | none |
| 2 | PR 1. Distribution serves a variant on its own branch and tag family | [`phase-2.md`](./phase-2.md) | none |
| 3 | PR 1. `marketplace publish` builds, verifies and advances each variant on its own | [`phase-3.md`](./phase-3.md) | 1, 2 |
| 4 | PR 1. The rehearsal publishes the variants and checks their agents carry `model` | [`phase-4.md`](./phase-4.md) | 3 |
| 5 | PR 2. `--model` tier overrides, the interactive question, the Copilot warning | [`phase-5.md`](./phase-5.md) | 1 |
| 6 | PR 2. Setup reads which catalog a host holds, from its URL and ref | [`phase-6.md`](./phase-6.md) | 2 |
| 7 | PR 2. A preset registers the hosted variant and switches the host itself | [`phase-7.md`](./phase-7.md) | 3, 5, 6 |
| 8 | PR 2. Guides and memory | [`phase-8.md`](./phase-8.md) | 7 |

## External sources

| URL | What it settled |
| --- | --- |
| none | the host docs facts are the spike's, quoted under Decisions |

## Impact

| Category | Verdict and evidence | Handled in |
| --- | --- | --- |
| Runtime | Two more branches and tag families on `ai-driven-dev/marketplaces` (`claude-models`, `codex-models`), pushed by the existing `aidd-bot` token behind `vars.AIDD_PUBLISH_MARKETPLACES`. The release job runs two more host verifications. Unverified: Codex installing a pinned agent from a plugin (open points). | 3, 4 |
| Regression | `stableVersionOf` filters tags by `<tool>-` prefix (`catalog-refs.ts`): a variant tag sliced by the default prefix reads `models-v…`, refused by `isReleaseVersion`; the reverse never matches; `readRefs` fetches `refs/tags/<branch>-v*` (`git-catalog-session.ts`), disjoint for `claude` and `claude-models`. Both to be locked by phase 2 tests. Claude's pinned local build moves from full ids to aliases: `framework-build` golden and `models-section` tests change on purpose. Risk medium. | 1, 2 |
| Regression | Setup registration is built around a local built directory (`register-marketplace.ts` `builtIdentityOf`, `native-catalog-proof.ts` `proveAddedSource` realpaths it, `marketplace-list-parsers.ts` proves only local rows). A Git source is new to setup: deliverable 2 of the hosted distribution plan, never built. Risk high. | 6, 7 |
| Architecture | No new inter-context edge. Channel naming stays in `distribution` (a `variant` field on the tag and advance requests); the variant capability is a `tools` models answer; orchestration pairs them. `PublishToolCatalog` keeps 5 dependencies: the provider rides the `MarketplaceBuild` request. | 1, 2, 3 |
| Documentation | `docs/INSTALL.md`, `cli/README.md` setup flags, `docs/SUBAGENTS.md` models, distribution memory, the hosted distribution spec (amended: variant is an addition). | 8 |

## Rules

| Rule | Why it applies |
| --- | --- |
| `.claude/skills/working-on-cli` (`01-tool`, `02-command`, `03-domain`, `04-failure`, `05-test`) | layers, ports, profile sections, contract suites |
| `aidd_docs/memory/coding-assertions.md` | test first and red; every guard ships with the mutation that proves it |
| `aidd_docs/memory/internal/cli/testing.md` | no real host binary in a test; sandboxed runs relocate `HOME` and tool homes; fixtures read-only |
| `aidd_docs/memory/internal/cli/distribution.md` | one name `aidd-framework`; immutable tags; stable moves forward only after the host installed from the tag |
| `aidd_docs/memory/internal/cli/host-registration.md` | `HostActions` is shared with setup, sync, clean, doctor; verification reads the adapter by shape |
| Use-case shape: at most 5 constructor dependencies (`cli/tests/architecture/use-case-shape.ts`) | `PublishToolCatalog` is at 5 |
| `.claude/rules/04-tooling/4-cli-test-cleanup.md` | delete every chat a real-binary check creates |
| `aidd_docs/memory/vcs.md` | `feat/…` branches, two draft PRs to `next` |

## Decisions

| Decision | Why |
| --- | --- |
| Variant channel is `<tool>-models` (branch) and `<tool>-models-v<semver>` (tags), never `<tool>/models` | git refuses `refs/heads/claude` beside `refs/heads/claude/models`; the hyphen keeps both prefix readings disjoint through `isReleaseVersion` |
| Distribution derives the channel from `{ tool, variant?: "models" }`; orchestration never spells a ref | ref naming is distribution's, as today |
| The hosted variant is declared on the tool's `ModelsSection` (`hostedVariant: <provider>`), answered by `agentModels()`; claude `anthropic`, codex `openai`, copilot none | the capability is about models, not about the host's Git verbs; no list in orchestration |
| Claude aliases are an `alias` field on the anthropic tier rows of `AGENT_MODELS`, emitted when the claude `ModelsSection` says `aliases: true` | one table; aliases for every Claude pinned build (one build path, one golden) |
| `hostedCatalogOf` returns one entry per catalog (default, plus variant); `PublishMarketplaces` runs each through its report-and-continue | a variant failure is isolated for free and named `<tool> (models)` |
| The variant build reuses `buildContract(mode, provider)` through an optional `provider` on the `MarketplaceBuild` request | the existing pinning step, no second mechanism |
| The rehearsal checks variant agents in the throwaway remote's variant tag; the CLI adds no publish-time rule for it | a check of the rehearsal, not a publication rule; the golden proves the build per commit |
| The model choice is settled before install: `InstallWithAgentModels` saves it once, a flagged one before `RunSetup`, an interactive one when `RunSetup` reports the chosen tools, so the first install already registers the variant or builds pinned; `SetAgentModels` then refreshes the agents against that record, never saving again | today `setup.controller.ts` installs, then `SetAgentModels` rebuilds; a Git registration swapped after an install would install twice |
| A preset registers the variant at its release tag (`<tool>-models-<release>`), the release setup resolved; no tag (publication failed) falls back to the local pinned build with a warning | the host reads what setup's source says, and a missing variant never blocks setup |
| Tier overrides persist in the provider's own entry of the agent-model store, one file and one write; the build cache key is provider plus sorted overrides | `sync` and `--agents-only` rebuild the same models; a changed override makes the cache stale |
| `--model` with no `--provider` starts from the tool's saved provider, else its first | the spec's "starting from a preset" |
| Fallback cut line: if phase 6 or 7 is not green by the release, PR 2 ships phases 5 and 8 and `--provider` stays on the local pinned build. Taken first, then lifted: the recorder showed both hosts keep the ref in their own registry file (spec, Decisions), and phases 6 and 7 shipped | phases 5 and 8 hold the user-visible tier knobs; hosted registration is the high-risk part |

**Spike evidence.** Scratchpad probes on real accounts, in isolated homes, chats deleted.

| Fact | Host | Consequence |
| --- | --- | --- |
| A plugin agent (`--plugin-dir`) with `model: opus` ran on claude-opus-5-5 while the session ran sonnet; a project agent the same | claude 2.1.337 | aliases work for plugin agents |
| A parent passing `model` on the Agent call overrides the agent's frontmatter | claude 2.1.337 | the pin is a default, not a lock |
| Aliases `sonnet`, `opus`, `haiku`, `inherit` resolve to the newest; `CLAUDE_CODE_SUBAGENT_MODEL` with `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` overrides | claude docs | a hosted alias catalog never goes stale with a model release |
| Plugin and project agents with any pinned model (`claude-opus-5.5`, `gpt-6-luna`, `mai-code-2-flash`) fail `400 The requested model is not supported.` (`modelSelectionSource: agent_definition_default`); unpinned, the same agent completes on the session model | copilot 1.0.114, one account | no hosted Copilot variant; warn on pin |
| An agent declared by `-c agents.probe.config_file=…` with `model = "gpt-6-luna"` ran its child on gpt-6-luna (session gpt-6.1-terra); unpinned, the child inherited gpt-6.1-terra | codex 0.172.0 | Codex honours a file's model |
| `gpt-bogus-9` answered `Agent errored: The 'gpt-bogus-9' model is not supported when using Codex with a ChatGPT account.`; the parent continued | codex 0.172.0 | an unknown id fails at run time only: warn, never refuse |
| Same name with another URL or ref is refused, exit 1; switch is remove, add, reinstall; claude's remove deletes plugin options, secrets and data; codex's keeps the cached plugin | claude, codex, copilot (hosted distribution plan) | setup switches itself and warns before a claude removal |
| Recorded after a Git add: claude lists `{name, source: "git", url, ref}` and keeps the same source in its registry; codex lists `marketplaceSource: {sourceType: "git", source}` with no ref and keeps `ref` in `$CODEX_HOME/config.toml` | `cli/tests/fixtures/hosts/claude-2.1.333`, `codex-0.172.0` | phase 6 reads the ref from each registry file |
| A ref switch is remove, add, reinstall: claude's remove uninstalls and says options, secrets and data go; codex's keeps the cached plugin and `enabled = true`, and the reinstall at the new ref replaces the cached copy | same fixtures | phase 7 switches by `replaceRegistration`; codex needs no consent |

**Open points to verify.**

| Point | How to verify |
| --- | --- |
| Codex installs a plugin agent's `model` from a Git catalog | phase 4 task 2, before PR 1 merges; if it fails, codex drops `hostedVariant` and PR 1 ships the Claude variant alone |
| After a switch, Codex's pinned `.toml` replaces the cached unpinned one | Measured on the recorder's catalog: the reinstall at the new ref replaces the cached plugin; phase 7 sandbox for the framework's own agents |
| How claude and codex list a Git registration (`sourceType`, URL, ref spelling) | Measured, see spike evidence |
| `HostActions` gains `addGitMarketplace` or setup reads the adapter by shape, as verification does | Decided: `HostActions` gains it, covered by `host-actions.contract` |
| Copilot's refusal of a pinned model on other plans | one account measured; the warning stays until a second plan is measured |
