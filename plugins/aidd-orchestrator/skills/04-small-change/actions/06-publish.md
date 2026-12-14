# 06 - Publish

```mermaid
flowchart TD
  entry(["Reports"])
  notes["Note each repeated outcome of flow.json"]
  commit[["/aidd-vcs:01-commit the task folder and push the branch"]]
  pr[["/aidd-vcs:02-pull-request opens the draft with the notes, the assumptions of the source and each report by path"]]
  published([Draft pull request URL])
  stopped([Commit, push or pull request failed])
  entry --> notes
  notes --> commit
  commit -->|pushed| pr
  commit -->|failed| stopped
  pr -->|opened| published
  pr -->|failed| stopped
```
