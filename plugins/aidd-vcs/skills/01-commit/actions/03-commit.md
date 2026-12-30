# 03 - Commit

Record the commit, and push it when asked.

## Input

The staged set, the message, and the `push` option, a trailing `push` argument.

## Process

1. Run `git commit` with the message.
   - Hook rejects it: apply a deterministic correction within the commit's files, stage it again, and repeat this step.
   - Correction needs judgment, leaves those files, makes no progress, or fails three times: leave no commit, report the hook and its error, then stop.
2. Push the branch only when the `push` option is set.
   - Push rejected: keep the commit, and report the remote's error as the push outcome.
3. Check that `git rev-parse HEAD` returns the new sha, fix what fails, and repeat until it passes.
4. Report the commit.
   - Short sha, subject and branch.
   - File count and correction count.
   - Push outcome.
5. Read [collect](01-collect.md) while a concern is left to commit.

## Output

The commit on the branch, pushed when asked, and its report.

## Rules

- Never `--force` push, and use `--force-with-lease` only when explicitly asked.
- Never broaden the change to make a check pass.
- Never bypass a hook.
