# Plan-status hedge

The plan's `status:` frontmatter refines the build-to-ship pin, so review is never skipped nor premature.

| Plan `status:`               | Pin                                   |
| ---------------------------- | ------------------------------------- |
| `pending`                    | To implement                          |
| `in-progress`                | Implement alone                       |
| `implemented`                | Review, or Ship once reviewed (below) |
| `blocked`                    | surface the blocker, not a normal pin |
| the field is missing or unreadable | surface the plan as broken, not a normal pin |

The plan has no reviewed status; review is recorded in the `review.md` beside it (`aidd-dev:05-review`). For an `implemented` plan, the `Verdict:` of the last `## Round` decides, unless HEAD has moved past the sha in its `Diff:` line, which keeps Review:

| Verdict             | Pin                                   |
| ------------------- | ------------------------------------- |
| `approve`           | Ship (commit, pull request)           |
| `changes-requested` | Implement alone, to fix the findings  |
| `blocked`           | surface the blocker, not a normal pin |

No `review.md` keeps Review.
