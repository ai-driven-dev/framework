# VCS

## Platform

- Platform: GitHub, `ai-driven-dev/framework`, driven through `gh`; tickets are GitHub Issues.

## Branches

- `main` is production and GitHub's default; `next` is integration, the target of day-to-day work. `gh pr create` needs `--base next`.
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

- Only `hotfix/*` targets `main`; everything else ships in the weekly release.
- Automation owns `promote/*` and `back-merge/*`, outside this table.

```mermaid
flowchart LR
    Work["feat, fix, docs, refactor, chore, test"] -->|pull request| Next["next"]
    Next -->|"weekly promote/*"| Main["main"]
    Hotfix["hotfix/*"] -->|pull request| Main
    Main -->|"back-merge/* after each release"| Next
```

## Commits

- Conventional Commits, enforced by `commitlint.config.cjs`; read it first, it wins over this page.
- Types: `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, `test`. Header at most 100 characters, type lowercase.
- Scope is optional and kebab-case; an unlisted one only warns. release-please attributes a change by changed path, never by scope.
- A breaking change goes in the footer: `BREAKING CHANGE: …`.

## Pull requests

- A stacked pull request targets its base branch. Retarget it with `gh pr edit <n> --base next` before merging the base.
- Never delete a branch another open pull request targets: GitHub closes that pull request.
- After a squash merge of the base, replay only the dependent's commits: `git rebase --onto origin/next <base's last commit>`, then `--force-with-lease`.
- A merge into `next` closes no issue, whatever the method, because `next` is not the default branch: close it by hand with the evidence.
- Only a Maintainer merges: one Maintainer approval and green checks by default, two for a change across plugins, a contract, the license or the governance.

## Agent may

- Never push to `main` or `next`: both rulesets require a pull request and refuse force-pushes and deletion.
