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

Review stays pinned when:

- there is no `review.md`, no round, or no readable `Verdict:`;
- the round lists an `Out of the diff:` criterion (a partial review);
- HEAD's short sha differs from the one after `...` in the round's `Diff:` line, or the working tree has changes the round does not list.
