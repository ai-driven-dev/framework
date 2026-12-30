# 01 - Collect

Stage the change of one concern for one commit.

## Input

The request, its paths if any, and the mode.

## Process

1. Group the diff by concern.
2. Stage the files of one concern.
   - Paths given: stage exactly those.
   - No paths: keep what is already staged, never adding an unstaged file on your own.
3. Stage mixed concerns one at a time with `git add -p`.
   - `interactive`: propose each split with its scope and reason, and wait for approval.
4. Check that the staged set covers one concern and that each file the user did not name or stage is untouched, fix it, and repeat until it passes.
5. Read [message](02-message.md).

## Output

The staged set of one commit, and the concern it covers.
