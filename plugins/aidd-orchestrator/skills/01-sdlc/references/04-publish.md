# Open the draft pull request

```mermaid
flowchart TD
  entry(["Trusted outcome, its notes, the candidate SHA, the branch and the task folder"])
  commit[["/aidd-vcs:01-commit the task folder and push the branch"]]
  verify["Check that the pushed tip is the candidate SHA plus only task folder commits"]
  pr[["/aidd-vcs:02-pull-request opens the draft with the notes and the artifact list"]]
  published([Draft pull request URL for the checked candidate])
  candidate-changed([Pushed tip changes code after the candidate SHA])
  stopped([Commit, push or pull request unavailable, with completed effects reported])
  entry --> commit
  commit -->|pushed| verify
  commit -->|failed| stopped
  verify -->|matches| pr
  verify -->|code-changed| candidate-changed
  pr -->|opened| published
  pr -->|failed| stopped
```
