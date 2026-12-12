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

- Everything batches on `next` and ships in the weekly release. **Only `hotfix/*` targets `main`.**
- The issue type categorizes, it never routes, and the form stamps it — never set it by hand. Labels exist only where a bot or a human reads one (`.github/labels.yml`).
- The board does not advance on its own; it is moved by hand, by a human or an agent through `gh`. Board conventions are in `backlog.md`.


## Pull requests

- Contributors without push access must push to their fork and explicitly target the original repository's `next` branch: `gh pr create --repo ai-driven-dev/framework --base next --head YOUR-USERNAME:your-branch-name`. Omitting `--base next` targets the default `main` branch.
- A pull request stacked on another targets that branch, not `next`. Before merging the base, retarget the dependent one: `gh pr edit <n> --base next`. GitHub closes a pull request whose base branch is deleted, unless the deletion is the merge's own, so never delete a branch another open pull request targets.
- A squash merge of the base leaves the dependent branch carrying the base's original commits, and it conflicts with `next`. Replay only its own commits: `git rebase --onto origin/next <base's last commit>`, then push with `--force-with-lease`.
- Automation owns `promote/*` and `back-merge/*`, outside this table.

## Commits

- Conventional Commits, per `commitlint.config.cjs`; release-please attributes a change by changed path, never by scope.
- A breaking change goes in the footer: `BREAKING CHANGE: …`.

## Pull requests

- A stacked pull request targets its base; retarget it to `next` before the base merges, or GitHub closes it.
- A merge into `next` closes no issue, `next` not being the default branch: close it by hand with the evidence.
- Who approves and merges: `GOVERNANCE.md`.
