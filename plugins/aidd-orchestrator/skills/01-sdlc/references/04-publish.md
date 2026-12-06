# Open the draft pull request

```mermaid
flowchart TD
  entry(["Trusted outcome, its notes, the branch and the task folder"])
  commit[["/aidd-vcs:01-commit what Check wrote and push the branch"]]
  pr[["/aidd-vcs:02-pull-request opens the draft with the notes"]]
  published([Draft pull request URL])
  stopped([Commit, push or pull request unavailable, with completed effects reported])
  entry --> commit
  commit -->|pushed| pr
  commit -->|failed| stopped
  pr -->|opened| published
  pr -->|failed| stopped
```
