---
status: draft
---

# Run the framework's agents on chosen models

## Target

`aidd setup` lets a user keep the session model, pick a provider preset, or override any of the three tiers, and each framework agent then runs on its tier's model: from a hosted "with models" catalog on Claude Code and Codex for a preset, from a local build otherwise.

## Hard constraints

- The role to tier mapping is the framework's, fixed and shown to the user; the only user knobs are the three tier models (light, standard, smart). No per-agent setting.
- With no choice, nothing is pinned, as today, and the default hosted catalogs stay unpinned.
- A hosted model variant exists for Claude Code and Codex only, because their profiles declare one; it is named `aidd-framework`, served on its own stable branch and tag family, and published with the same build, verify-before-advance and switch as the default catalog.
- A variant ref is never read as a default one, nor the reverse.
- A variant's publication failure never stops a default catalog's, and is named in the run's output and exit status.
- The Claude Code variant names models by alias (`haiku`, `sonnet`, `opus`); the Codex variant by the provider's model ids.
- A tier override builds the catalog locally; an unnamed tier keeps the preset's model, and every tier keeps the preset's effort.
- A model id outside the framework's table is accepted with a warning that names the table's ids for that tier.
- Pinning a model for Copilot warns that some Copilot plans refuse a pinned agent model.
- Setup detects which catalog (default, variant or local build) a host holds and switches it itself: remove, add, reinstall. Before a Claude Code removal it warns that plugin options, secrets and data are lost, and asks for confirmation.

## Non-goals

- A model per agent, or a user-defined role to tier mapping.
- A hosted Copilot variant, a hosted catalog for custom tiers, a hosted variant for any other provider.
- A custom effort.
- Checking a typed model id against the provider before use.

## Done-when

- After a release, a clean Claude Code profile adds `aidd-framework` from the `claude-models` stable branch and its installed agents carry `model: haiku` or `model: opus` per role; a clean Codex profile does the same from `codex-models` with the table's openai ids.
- `aidd setup --provider anthropic --ide claude` registers the Claude Code variant; `--provider openai --ide codex` the Codex one; `aidd setup` with neither flag registers the unpinned catalog as today.
- `aidd setup --model smart=<id>` builds locally: the reviewer runs on `<id>`, the other roles on the preset's models; an id outside the table prints a warning and still installs.
- Interactive setup asks session, preset or custom; custom asks one question per tier, prefilled with the preset's model and listing the agents on that tier, and Enter keeps it.
- Rerunning setup with another choice moves the host from default to variant, or back, with no manual step and with the Claude Code loss warning shown before the removal.
- A Copilot setup with a pinned model completes and prints the plan warning.
- `aidd setup --model fast=<id>` is refused, naming the three tiers, and changes nothing.
- A failed variant publication leaves the variant's stable branch on its previous release while the default catalogs advance, and the run exits non-zero naming the variant.
- The rehearsal publishes the variants against a throwaway remote and fails when a built variant agent carries no `model`.
- The install guide names the variant branches in one line.

## Deferred

Setup installing a hosted variant and switching a host between catalogs (phases 6 and 7) are not shipped: hosts list a Git registration in a shape aidd does not parse yet, and Codex does not report the ref, so the pinned release cannot be proven from the host. Until then `--provider` builds locally, the variant branches stay unadvertised, and the done-when items on registering, switching, the Claude Code removal confirmation and the install guide line wait for that follow-up.

## Decisions

- Claude Code's local pinned build names models by alias too, so local and hosted agents are identical.
- Codex is never asked the `standard` tier: aidd leaves its main session model to the user.
- A switch that removes a Claude Code catalog asks for confirmation; non-interactive, it needs `--yes`, else it is refused and nothing changes.

## Stakeholders

- Decider: framework maintainer
- Owner: framework maintainers
- Consumer: users installing AIDD through `aidd setup` or their tool's marketplace

## Context

- [Hosted marketplace distribution spec](../../2026_11/2026_11_25_marketplace-distribution/spec.md), its plan's measured switching behaviour and deliverable 2 outline
- Spike on pinned agent models: [plan.md](plan.md), spike evidence
