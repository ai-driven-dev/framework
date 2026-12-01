# Deployment

How the repository ships: CI, targets and release. CLI build and publish: [CLI deployment](internal/cli/deployment.md).

## Pipeline

| Workflow | Runs |
| --- | --- |
| `ci.yml` | commitlint, then release-please on `main` and the release jobs |
| `cli-ci.yml` | the `cli` and `kanban` gates |
| `validate.yml` | manifests against their schemas, and the pre-commit over the whole tree |
| `codeql.yml` | code scanning |
| `promote.yml` | checks the release video, opens the `next` to `main` PR, auto-merges |
| `release-video-dry-run.yml` | renders the release video on a pull request touching it, publishing nothing |
| `back-merge.yml` | folds `main` into `next` after each release |
| `dependabot-auto-merge.yml` | merges dependency PRs that pass |
| `close-finished-milestones.yml` | closes a milestone once its issues are |
| `star-history.yml` | refreshes the README star chart |
| `opencode.yml` | runs the OpenCode agent on the repository owner's `/opencode` comment |

- Manual runs: `promote.yml`, `close-finished-milestones.yml`, `star-history.yml`.

## Environments

Only release assets and packages ship.

| Target | Where |
| --- | --- |
| Repository | <https://github.com/ai-driven-dev/framework> |
| npm | `@ai-driven-dev/cli` |
| Archives | GitHub Releases |
| Hosted marketplaces | <https://github.com/ai-driven-dev/marketplaces> |
| Mirror | GitHub Packages, npm package only, best-effort |

## Release

Branch model: `vcs.md`. Cadence and safety rules: [`RELEASE.md`](../../RELEASE.md).

- The release PR merges with `--merge --admin`, the only method `.github/rulesets/main.json` allows.
- So `main` never holds merged but unversioned code.
- Tags: umbrella, `cli-v<semver>`, `<plugin>-v<semver>`.
- `scripts/credit-release-authors.cjs` appends each line's author, human co-authors and the authors of the pull requests its own one supersedes, as `(@login, ...)`.
- The umbrella stays a draft until every asset is attached; n8n listens for its publication.
- After publication, one job runs `aidd marketplace publish` at the release tag. For each tool whose profile declares an unattended Git catalog, it rebuilds the marketplace (never unzips the release asset: byte identity with the attached ZIP is not checked), pushes the immutable version tag, installs from that tag with the tool's real client, and only then advances the stable branch. A tool that fails keeps serving its previous release, the others still publish, and the run exits non-zero naming it. n8n announces the release on its publication, before the catalogs move.
- Publication runs only while `AIDD_PUBLISH_MARKETPLACES` is `true` on `framework`, and needs `marketplaces` in the `aidd-bot` GitHub App installation with Contents write access. Every hosted catalog is named `aidd-framework`.
- `marketplace-dry-run.yml` runs the same command against a throwaway remote on every pull request, as a required check on `next` and `main`: it does its host work only when a rehearsed path changed, so a client bump merges only after the real hosts rehearsed it.
- A failed video build keeps the release a draft: nothing is announced without its video.
- A failed YouTube upload still lets Discord and Skool post, without the video link.
- Their text is the video's programme, one section per theme.

- Config: `release-please-config.json`. Versions: `.release-please-manifest.json`.

## Gotchas

- `build-per-tool` builds the CLI from the run's own checkout, never a published version: nothing to bump or go stale.
- Host client versions are pinned in `.github/marketplace-clients/`, which Dependabot watches. The distribution repository is named in one place, `.github/actions/marketplace-token/action.yml`.

## Local reload

- `make reload` installs every plugin from this checkout into the installed hosts with `aidd setup --global` (`scripts/dev-sync.sh`).

## Monitoring

- None: a failure is a red run; `back-merge.yml` opens an issue when it cannot push.
