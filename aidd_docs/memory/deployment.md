# Deployment

## Pipeline

- GitHub Actions: `ci.yml` runs commitlint and, on `main`, release-please and the release jobs; `cli-ci.yml` runs the `cli` and `kanban` gates.

## Environments

- No server or container: npm through OIDC trusted publishing, GitHub Releases archives, a best-effort GitHub Packages mirror.

## Release

- Weekly promotion, hotfix and failed steps: `RELEASE.md`.
- Tags: umbrella `v<semver>`, `cli-v<semver>`, `<plugin>-v<semver>`; `publish-cli` runs when `cli` is in `paths_released`, never on a tag.

## Monitoring

- None: a failure is a red run.
