# 01 - Collect

Resolve the base and gather the change to describe.

## Input

An optional base overriding the resolved one, and the existing request when there is one.

## Process

1. Read the VCS tool from project memory, else infer it from the remote URL.
2. Resolve the base.
   - Existing request: use its base.
   - Base given: use it.
   - Otherwise: map the branch prefix through the convention in `aidd_docs/memory/vcs.md`, else take the repository's default branch, never assuming `main`.
3. Summarize the change from the full diff between the base and the head.
4. Read [draft](02-draft.md).

## Output

The VCS tool, the head and base, and the change summary.
