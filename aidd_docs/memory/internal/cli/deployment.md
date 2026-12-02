# CLI Deployment

Repository pipeline and release: [`../../deployment.md`](../../deployment.md).

- `cli-ci.yml` has no `paths` filter, so its required check is always satisfiable; its `changes` job decides which jobs have work.
- The `gate` job (`cli / gate`) fans every job in; it is the one CLI check `.github/rulesets/` requires.
- release-please tags this package `cli-v<semver>`; `publish-cli` runs when `cli` is in `paths_released`, never on a tag.
- npm is the load-bearing step: `npm publish` under OIDC, no token; the GitHub Packages step is `continue-on-error`.
- `aidd update` reads the latest version from npm dist-tags: [`decisions/self-update-version-source-npm.md`](decisions/self-update-version-source-npm.md).
