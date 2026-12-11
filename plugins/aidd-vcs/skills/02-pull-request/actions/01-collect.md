# 01 - Collect

Resolve the base branch and gather the change to describe.

## Input

An optional base branch, or a head and base with expected remote SHAs supplied by a caller.

## Output

The VCS tool, the head and base branches, the commits and changed files since the base, and any supplied SHA constraints.

## Process

1. **Tool.** Use the VCS tool from project memory, else infer it from the remote URL.
2. **Base.** Use a provided base, else resolve it per the project's branch convention, else the repo's default branch. Surface the base and why.
3. **Gather.** Summarize the change against the resolved base, using the supplied head and base SHAs when present.

## Test

- The resolved base matches the branch prefix when one maps, not a blind `main`.
- The summary reflects the commits between base and head.
