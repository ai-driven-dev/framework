# 07 - Publish

```mermaid
flowchart TD
  entry(["Reports"])
  notes["Note each finding the reports show came back after its repair, any behavior pin.md flags as wrong, and for performance the figures of pin.md and assert.md"]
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
