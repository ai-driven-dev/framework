# Backlog

## Supports

| Support | Authority for | Role |
| --- | --- | --- |
| GitHub Issues | the work items, their type and their scope | where a change is agreed before a branch exists |
| AIDD Roadmap board (`ai-driven-dev` org project 8) | order, status, and what ships next | the roadmap's single source of truth |
| Milestones | themes | one milestone per theme; no milestone means backlog |
| GitHub Discussions (`ai-driven-dev/framework`) | ideas and their upvotes | where an idea is weighed before it becomes an issue |
| `aidd_docs/` task documents | the local plans, specs and reviews behind an issue | never replaces the issue |

- Issue forms stamp the issue type; labels and their manual sync: `.github/labels.yml`.

## Workflow

| Board status | Meaning |
| --- | --- |
| Ideation | weighed, not agreed |
| Todo | agreed, not started |
| In Progress | being worked |
| In review | a pull request is open |
| Done | merged |

- The board moves by hand, by a human or an agent through `gh`; no workflow advances it.

## Planning

- Priority: a public 👍 is a signal, not a vote; only Core Team, Certified and Maintainer votes count (`GOVERNANCE.md`).

## Relations

- An `aidd_docs/` task folder is grouped by its parent document: `plan.md`, then `master-plan.md`, then `spec.md`.
- A sub-document's status never moves its parent.
