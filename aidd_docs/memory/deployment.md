# Deployment

## Pipeline

- GitHub Actions. The rulesets for `main` and `next` require `lefthook (framework-local checks)`, `Commitlint` and `cli / gate`.
- A push to `main` runs release-please, which opens the release PR and auto-merges it, then the release jobs. CLI pipeline: [`internal/cli/deployment.md`](internal/cli/deployment.md).
- `promote.yml` (manual) opens the `next` to `main` PR; `back-merge.yml` folds `main` into `next` after each release.

## Environments

- No server, container or infrastructure code: what ships is release assets and packages.
- npm `@ai-driven-dev/cli` (OIDC, no token), a best-effort GitHub Packages mirror, and GitHub Releases archives.

## Release

- Cadence, safety rules and failure handling: [`RELEASE.md`](../../RELEASE.md). Branch model: `vcs.md`.
- The release PR merges with `--merge --admin`, the only method `.github/rulesets/main.json` allows.
- Config: `release-please-config.json`; versions: `.release-please-manifest.json`.
- Tags: umbrella `v<semver>`, `cli-v<semver>`, `<plugin>-v<semver>`. The umbrella release stays a draft until every asset is attached; publishing it fires the announcements.

## Monitoring

- None: a failure is a red run, and `back-merge.yml` opens an issue when it cannot push.
