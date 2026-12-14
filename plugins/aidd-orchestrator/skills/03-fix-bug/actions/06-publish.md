# 06 - Publish

```mermaid
flowchart TD
  entry(["Reports"])
  notes["Note each repeated outcome of flow.json"]
  pr[["/aidd-vcs:02-pull-request opens the draft from the pushed branch with the notes, the assumptions of the source and each report by path"]]
  commit[["/aidd-vcs:01-commit the task folder and push the branch"]]
  published([Draft pull request URL])
  stopped([Publish failed])
  entry --> notes
  notes --> pr
  pr -->|opened| commit
  pr -->|failed| stopped
  commit -->|pushed| published
  commit -->|failed| stopped
```

## Rules

- Route `published` once the draft is open, before the commit, so the commit holds flow.json as ended.
