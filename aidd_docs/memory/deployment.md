# Deployment

How the repository ships: CI, targets and release.

## Pipeline

| Workflow | Runs |
| --- | --- |
| `ci.yml` | commitlint, then release-please on `main` and the release jobs |
| `promote.yml` | checks the release video, opens the `next` to `main` PR, auto-merges |
| `dependabot-auto-merge.yml` | merges dependency PRs that pass |

- Every other workflow in `.github/workflows/` is named for what it runs, most with a header comment.

## Environments

| Target | Where |
| --- | --- |
| Repository | <https://github.com/ai-driven-dev/framework> |
| npm | `@ai-driven-dev/cli` |
| Archives | GitHub Releases |
| Mirror | GitHub Packages, npm package only, best-effort |

## Release

Cadence and safety rules: [`RELEASE.md`](../../RELEASE.md).

- The umbrella release stays a draft until every asset, the video included, is attached; n8n announces its publication.
- A failed YouTube upload still lets Discord and Skool post, without the video link.
- Their text is the video's programme, one section per theme.

- Config: `release-please-config.json`. Versions: `.release-please-manifest.json`.

## Local reload

- `make reload` installs every plugin from this checkout into the installed hosts with `aidd setup --global` (`scripts/dev-sync.sh`).
