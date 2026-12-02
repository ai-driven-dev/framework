# Deployment

## Pipeline

- GitHub Actions. The rulesets for `main` and `next` require `lefthook (framework-local checks)`, `Commitlint` and `cli / gate`.
- `cli-ci.yml` has no `paths` filter, so its required check can always pass; its `changes` job decides which jobs have work.
- A push to `main` runs release-please: it opens the release pull request and merges it with `--merge --admin`, then the release jobs run.

```mermaid
flowchart TD
    Promote["promote.yml, manual"] -->|"release video check, next into main"| Main["main"]
    Main --> RP["release-please pull request, merged by the bot"]
    RP --> Tags["tags and a draft umbrella release"]
    Tags --> Assets["bundle, per-tool distributions, plugin archives, video"]
    Tags --> Npm["publish-cli: npm, when cli is released"]
    Assets --> Publish["publish-release: draft to latest"]
    Publish --> Announce["YouTube, then Discord and Skool"]
    Publish --> Back["back-merge.yml: main into next"]
```

## Environments

- No server, container or infrastructure code: what ships is release assets and packages.
- npm `@ai-driven-dev/cli` through OIDC trusted publishing, no token; npm is the load-bearing step.
- A GitHub Packages mirror, `continue-on-error`, and GitHub Releases archives.

## Release

- Weekly: plan the release video until its check passes, then run `promote.yml`; a release happens only when there is work.
- `main` takes merge commits only (`.github/rulesets/main.json`): a squash hides the paths release-please attributes by, and a rebase breaks the back-merge.
- Config: `release-please-config.json`; versions: `.release-please-manifest.json`. `release-as` forces a version and is removed after the release.
- Tags: umbrella `v<semver>`, `cli-v<semver>`, `<plugin>-v<semver>`. `publish-cli` runs when `cli` is in `paths_released`, never on a tag.
- The umbrella stays a draft until every asset is attached, so nothing is announced without its video.

| A step fails | Then |
| --- | --- |
| the video, a bundle or a distribution | the release stays a draft; once fixed, `gh release edit <tag> --draft=false --latest` |
| the YouTube upload | Discord and Skool post without the video link |
| the back-merge cannot push | `back-merge.yml` opens an issue |

- Hotfix: branch `hotfix/*` from `main`, keep every commit conventional, and merge with `gh pr merge <n> --merge --body ""`, or release-please lists the change twice.

## Monitoring

- None: a failure is a red run.
