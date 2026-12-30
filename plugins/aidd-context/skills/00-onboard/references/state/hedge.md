# Plan-status hedge

The plan's `status:` frontmatter refines the build-to-ship pin, so review is never skipped nor premature.

| Plan `status:`               | Pin                                   |
| ---------------------------- | ------------------------------------- |
| `pending`                    | To implement                          |
| `in-progress`                | Implement alone                       |
| `implemented`                | Review, or Ship once reviewed (below) |
| `blocked`                    | surface the blocker, not a normal pin |
| the field is missing or unreadable | surface the plan as broken, not a normal pin |

The plan has no reviewed status; review is recorded in the `review.md` beside it (`aidd-dev:05-review`). For an `implemented` plan, the `Verdict:` of the last `## Round` decides:

| Verdict             | Pin                                                           |
| ------------------- | ------------------------------------------------------------- |
| `approve`           | Ship (commit, pull request)                                   |
| `changes-requested` | Implement alone, to fix the findings or unchecked criteria    |
| `blocked`           | Implement alone, with the critical finding surfaced           |

`changes-requested` and `blocked` hold regardless. Review stays pinned instead of `approve` when:

- there is no `review.md`, no round, or no readable `Verdict:`;
- the round lists an `Out of the diff:` criterion (a partial review);
- the round is stale: HEAD's full sha does not start with the sha after `...` in its `Diff:` line, or it says `Uncommitted changes: no` and the working tree has changes other than `review.md`.

This reads the disk, so it wins over a `done-rule.md` ledger entry marking a read-only review done: a stale or partial round re-opens Review.
