---
description: branch, commit and pull request rules
---

# VCS

## Platform

- Platform: GitHub, `ai-driven-dev/framework`, driven through `gh`.

## Branches

- `main` is production and GitHub's default; `next` receives day-to-day work, so `gh pr create` needs `--base next`.
- Format: `type/short-description`. The prefix alone decides the pull request target; `aidd-vcs:02-pull-request` reads this table.

| I want to… | Branch | Commit | PR targets |
| --- | --- | --- | --- |
| ship a feature | `feat/…` | `feat:` | `next` |
| fix a bug | `fix/…` | `fix:` | `next` |
| change docs only | `docs/…` | `docs:` | `next` |
| refactor, no behaviour change | `refactor/…` | `refactor:` | `next` |
| build, config or deps | `chore/…` | `chore:` | `next` |
| add or update tests | `test/…` | `test:` | `next` |
| urgent production fix | `hotfix/…` | `fix:` | `main` |

- Automation owns `promote/*` and `back-merge/*`, outside this table.

## Commits

- Conventional Commits, per `commitlint.config.cjs`; release-please attributes a change by changed path, never by scope.
- A breaking change goes in the footer: `BREAKING CHANGE: …`.

## Pull requests

- A stacked pull request targets its base; retarget it to `next` before the base merges, or GitHub closes it.
- A merge into `next` closes no issue, `next` not being the default branch: close it by hand with the evidence.
- Who approves and merges: `GOVERNANCE.md`.
