# 01 -- Detect Context

Inspects the current repo and the active runtime to confirm preconditions.

## Input
- `cwd` (required) -- string, absolute path of the target repo

## Output
```json
{
  "repo_root": "/abs/path",
  "platform": "github",
  "remote_owner": "org",
  "remote_repo": "name",
  "default_branch": "main",
  "sdlc_capability_present": true
}
```

## Process

1. Resolve repo root via `git rev-parse --show-toplevel`.
2. Read `git remote get-url origin`, parse owner/repo, set `platform = "github"`. v1 supports GitHub only; abort with a clear message if the remote points elsewhere.
3. Read `git symbolic-ref refs/remotes/origin/HEAD` to get the default branch.
4. Search the loaded skills for one whose `description` says it delivers or fixes a request into a draft pull request. Match by description, not by hardcoded name. Set `sdlc_capability_present` accordingly.
5. Emit the JSON above.

## Test

Run the action against a known GitHub repo with a skill delivering into a draft pull request loaded: `repo_root` exists, `remote_owner`/`remote_repo` match `gh repo view --json owner,name`, and `sdlc_capability_present` is `true`. Disable that skill and re-run: `sdlc_capability_present` is `false`.
