# Deployment

## Pipeline

- GitHub Actions: `ci.yml` runs commitlint and, on `main`, release-please and the release jobs; `cli-ci.yml` runs the `cli` and `kanban` gates.

- `opencode.yml` responds to the configured user’s `/opencode` comments. The dedicated runner executes `opencode-review.yml` for configured PR reviews.

## Environments

- Releases use npm through OIDC trusted publishing, GitHub Releases archives and a best-effort GitHub Packages mirror. The [review runner](../../docker/aidd-opencode/runner/README.md) runs separately on a dedicated server.

## Release

- Weekly: `promote.yml` opens the `next` to `main` pull request and auto-merges it; release-please tags `main`; `back-merge.yml` folds `main` back into `next`.
- Tags: umbrella `v<semver>`, `cli-v<semver>`, `<plugin>-v<semver>`; `publish-cli` runs when `cli` is in `paths_released`, never on a tag.
- After publication, `aidd marketplace publish` pushes each tool's hosted catalog to <https://github.com/ai-driven-dev/marketplaces>: the immutable version tag first, the stable branch only once the tool's real client installed from it. It runs while `AIDD_PUBLISH_MARKETPLACES` is `true`; `marketplace-dry-run.yml` rehearses it on every pull request, as a required check.
- Host client versions are pinned in `.github/marketplace-clients/`, which Dependabot watches.

## Monitoring

- None: a failure is a red run.
