# 07 - Publish

```mermaid
flowchart TD
  entry(["Reports"])
  notes["Note each finding the reports show came back after its repair, each pinned test kept as public behavior and dropped as internal detail, any bug the net revealed, and for performance the baseline and final figures"]
  commit[["/aidd-vcs:01-commit the task folder"]]
  pr[["/aidd-vcs:02-pull-request opens the draft with the notes and each report by path"]]
  opened(["Draft pull request URL"])
  stopped(["Publish failed"])
  entry --> notes
  notes --> commit
  commit -->|committed| pr
  commit -->|refused| stopped
  pr -->|opened| opened
  pr -->|failed| stopped
```

## Rules

- A bug the net revealed is reported in the pull request, never fixed.
