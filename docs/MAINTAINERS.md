# Maintainers guide

- Who may do what: [Governance](../GOVERNANCE.md)
- How contributors work: [Contributing](../CONTRIBUTING.md)

## Your week

```mermaid
flowchart LR
  triage["Triage issues"] --> review["Review pull requests"] --> promote["Promote next to main"] --> release["Release<br/><i>automatic</i>"] --> backmerge["Back-merge<br/><i>automatic</i>"]
  classDef manual fill:#e9ddff,stroke:#8250df,color:#3b1d78
  classDef auto fill:#dafbe1,stroke:#1a7f37,color:#0f4d21
  class triage,review,promote manual
  class release,backmerge auto
```

| Task | How |
| --- | --- |
| Triage | New issues join the board. Give each a milestone or a priority. |
| Review | Approve as a code owner, then squash-merge. Rules: [Governance](../GOVERNANCE.md#code-decisions). |
| Dependencies | Patch and minor bumps merge on their own. For a major bump, review it, then `gh pr merge <n> --squash`. |
| Promote | Run the **Promote next to main** workflow. Steps: [Release](../RELEASE.md). |

## Where things live

| Thing | Where |
| --- | --- |
| Plugins | `.claude-plugin/marketplace.json` and `plugins/` |
| Backlog and roadmap | [Project board](https://github.com/orgs/ai-driven-dev/projects/8) |
| Roles and access | GitHub teams `core-team`, `certified-members`, `trusted-partners` |
| Branch protection | `.github/rulesets/main.json` |
| Releases | `ci.yml` and `release-please-config.json` |
| Pre-commit checks | `lefthook.yml` and `scripts/` |
| Content checks | `scripts/check/`: engine, repository contracts, `baseline.json` |
| Labels | `.github/labels.yml`, not synced: edit both by hand |

## Board fields

The board and its fields live on the GitHub Project, not in the repository.

| Field | Where | Answers | Values |
| --- | --- | --- | --- |
| Type | Issue | What kind | `Bug`, `Feature`, `Task` (set by the issue form) |
| Milestone | Repository | When | A theme |
| Priority | Project | In what order | `Urgent`, `High`, `Medium`, `Low` |
| Status | Project | Where it stands | Listed in [Contributing](../CONTRIBUTING.md#1-propose) |

- A milestone or a priority, never both.
- The scope goes in the title: `feat(aidd-pm): ...`.

## If `main` turns red after a bad squash

An admin:

1. Disables the "main protection" ruleset.
2. Force-pushes `main` back to the commit before the merge.
3. Re-enables the ruleset, and runs **Promote** again.

Release rules: [Release](../RELEASE.md#rules).

## Marketplace releases

After the GitHub release goes live, the CI runs `aidd marketplace publish --release <tag> --remote <distribution URL>`: for each tool whose host adds a Git catalog without a login, it publishes the immutable version tag in the [AIDD distribution repository](https://github.com/ai-driven-dev/marketplaces), installs from that tag with the tool's own client, and only then advances the tool's stable branch. Check the release recap for failures.

A run line `tagged, not verified` means the tag exists and the stable branch did not move: that tool keeps serving its previous release. Replaying the same release changes no ref, so rerun the job once the cause is fixed. The same command runs on every pull request that touches what it rehearses, against a throwaway remote (`--redirect`), as the required `Marketplace rehearsal` check; run it by hand with `workflow_dispatch` to also check the token can write. Details: [deployment memory](../aidd_docs/memory/deployment.md).

## Publish the sandbox kit

`build-and-push-kit` pushes one kit per coding agent listed in `kits/aidd-sbx/targets.yaml`, to `ghcr.io/ai-driven-dev/aidd-sbx-<agent>`, with `GITHUB_TOKEN`, which writes only a package granted to this repository. For each new agent, once:

1. Push the kit by hand with a classic token holding `write:packages`: `echo "$TOKEN" | docker login ghcr.io -u <user> --password-stdin`, then `node scripts/stamp-kit.js <agent> <release> <cli-version> /tmp/aidd-sbx-<agent>` and `docker buildx build /tmp/aidd-sbx-<agent> -f /tmp/aidd-sbx-<agent>/aidd-sbx-<agent>.yaml -t ghcr.io/ai-driven-dev/aidd-sbx-<agent>:bootstrap --push`.
2. In the package settings, under **Manage Actions access**, add `ai-driven-dev/framework` with the **Write** role.
3. Set the package visibility to **Public**, so `sbx kit add` pulls it without authentication.

## Add to the framework

| I want to add | Run |
| --- | --- |
| A skill | `/aidd-context:04-skill-generate` |
| An agent | `/aidd-context:06-agent-generate` |
| A rule | `/aidd-context:05-rule-generate` |
| A command | `/aidd-context:07-command-generate` |
| A hook | [Hooks](ARCHITECTURE.md#hooks) |
| A kind of artifact the content checks validate | [Contracts](ARCHITECTURE.md#contracts) |

## Create a plugin

1. Create `plugins/aidd-<name>/` ([layout](ARCHITECTURE.md#anatomy-of-a-plugin)).
2. Add it to `.claude-plugin/marketplace.json`, with `strict: true` and `metadata: { "recommended": false }`.
3. Add it to `release-please-config.json` and `.release-please-manifest.json`.
4. Try it: `/plugin marketplace add ./`, then `/plugin install aidd-<name>@aidd-framework`.
5. Run `pnpm exec lefthook run pre-commit`.
6. Open a pull request titled `feat(aidd-<name>): ...`.

## When protection or the bot breaks

| Case | Do |
| --- | --- |
| The `aidd-bot` App breaks | Release and Dependabot pull requests stop merging. Check its secrets `AIDD_BOT_APP_ID` and `AIDD_BOT_PRIVATE_KEY`. |
| Back-merge fails | It opens an issue. Resync with a `main` to `next` pull request. |
| `next` is missing | `git push origin main:next` |
| Change the protection | Edit `.github/rulesets/main.json`, then an admin runs `gh api -X PUT repos/ai-driven-dev/framework/rulesets/<id> --input .github/rulesets/main.json` |

## Writing docs

Applies to authored Markdown: READMEs, `docs/`, `ARCHITECTURE.md`, `CONTRIBUTING.md`. Memory has its own rules: [memory rules](../plugins/aidd-context/skills/02-project-memory/references/memory-rules.md).

| Page | Holds |
| --- | --- |
| A README | purpose, usage, limits; it links to the detail |
| An architecture page | components, boundaries, flows, invariants |

- Tables, lists, diagrams and code; no prose paragraphs.
- One sentence per bullet or cell, 25 words at most.
- A table for roles, a diagram for relationships.
- Each fact lives in one file; others link to it.
- Keep contracts, decisions, reasons, limits, procedures, anchors, generator markers, required versions and constants.
- Drop filler, history, plans, snapshots, measured timings, and any count no generator keeps.
- Never invent a performance requirement.
- Give each action its verification command.
- Before you finish, reread the scope, the facts kept, every command and every link.

## Do not edit by hand

| What | Generated by |
| --- | --- |
| Tool list in the README, `COMPATIBILITY.md` | `node scripts/sync-generated-docs.mjs` |
| Counts, tables and plugin cards in the README, `CATALOG.md` files, `docs/ARCHITECTURE.md` blocks | `node scripts/check/run.cjs --fix` (the pre-commit hook runs it) |
| `skills/*/scripts/lib/` files named after a `scripts/writer-kit/` file | `node scripts/check/run.cjs --fix`, which copies each kit file a skill script requires, and removes one no script requires |
| `skills/*/scripts/lib/`, `hooks/artifacts.cjs`, `hooks/lib/contracts/` (one engine in `lib/`), `hooks/lib/host.cjs` | `node scripts/check/engine/sync.cjs`, from `scripts/check/engine/`, each `contract.json` and `cli/assets/hooks-runtime/host-claude.cjs` |
