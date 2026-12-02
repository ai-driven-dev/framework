# Plan-status hedge

The plan's `status:` frontmatter refines the build-to-ship pin, so review is never skipped nor premature.

| Plan `status:`               | Pin                                   |
| ---------------------------- | ------------------------------------- |
| `pending`                    | To implement                          |
| `in-progress`                | Implement alone                       |
| `implemented`                | Review, or Ship once reviewed (below) |
| `blocked`                    | surface the blocker, not a normal pin |
| the field is missing or unreadable | surface the plan as broken, not a normal pin |

The plan has no reviewed status; review is recorded in the `review.md` beside it (`aidd-dev:05-review`). An `implemented` plan whose `review.md` last round ends on `Verdict: approve` pins Ship (commit, pull request). No `review.md`, or any other verdict, keeps Review.
