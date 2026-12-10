# 02 - Message

Write the commit message of one change.

## Input

The staged set, or for a message alone the change the request names, and an imposed message if any.

## Process

1. Read the diff to describe.
   - Commit: the staged set.
   - Message alone: the change the request names, else the staged diff, else the working diff.
2. Write the message from that diff per the project's commit rules, with an imperative subject and a body that says why when it is not obvious.
   - Project sets no commit rules: follow [commit-format.md](../references/commit-format.md).
   - Imposed message: use it as is.
   - Issue known: reference it in the body.
3. Show the message.
   - Message alone: stop.
4. Read [commit](03-commit.md).

## Output

The commit message, returned as is for a message alone.

## Rules

- Stage nothing and commit nothing.
- Describe only the change read, never unrelated files.
