# 01 - Prepare

Get the plan and the workspace ready to code.

## Input

A plan path or inline content.

## Process

1. Read the plan, and if there is none, stop and say `plan not found at <path>`.
2. Unless you are already on a feature branch, create one named per the project's convention, and announce it.
3. Run `git status`.
   - A file outside the feature folder is modified: stop and ask the user to commit it, stash it, or go on with it left out of every commit.
4. Mark the plan `in-progress` in its `status` field, without committing it yet.
5. Read [execute](02-execute.md).

## Output

The plan on a feature branch with `status: in-progress`.
