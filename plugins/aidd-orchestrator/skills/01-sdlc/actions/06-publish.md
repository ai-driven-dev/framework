# 06 - Publish

```mermaid
flowchart TD
  entry(["Reports"])
  notes["Note each finding that came back after its repair, in the last round of each stage report"]
  commit[["/aidd-vcs:01-commit the task folder"]]
  pr[["/aidd-vcs:02-pull-request opens the draft with the notes, the assumptions of spec.md and each report by path"]]
  opened([Draft pull request URL])
  stopped([Publish failed])
  entry --> notes
  notes --> commit
  commit -->|committed| pr
  commit -->|refused| stopped
  pr -->|opened| opened
  pr -->|failed| stopped
```
