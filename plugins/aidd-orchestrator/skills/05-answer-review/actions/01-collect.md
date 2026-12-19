# 01 - Collect

```mermaid
flowchart TD
  entry(["Pull request, and any refusal handed back"])
  take["Take the pull request without its mode word"]
  branch["Check out the pull request's branch"]
  read["Read its unresolved review threads, general comments, CI status and conflict with the base"]
  group["Group the comments on one defect, blockers first, and triage each group as fix, answer, ask or follow-up"]
  write["Write each group with its triage and evidence, or none, into triage.md"]
  open["Take an open group or a red CI or a conflict to approval, and nothing open to the end"]
  approve(("Wait for triage approval"))
  triaged(["triage.md ready"])
  empty(["Nothing to answer"])
  stopped(["Pull request unreachable or refused"])
  entry --> take
  take -->|reference| branch
  take -->|empty| stopped
  branch -->|checked-out| read
  branch -->|failed| stopped
  read -->|read| group
  read -->|unreachable| stopped
  group --> write
  write --> open
  open -->|feedback| approve
  open -->|nothing| empty
  approve -->|auto| triaged
  approve -->|approved| triaged
  approve -->|refused| group
```

## Rules

- Record in triage.md the pull request's head commit before any fix, and take the commit range of every later phase from it to the branch tip, so assert and review judge only this run's fixes.
- Reach the pull request through the VCS tool `aidd_docs/memory/vcs.md` names, else the one the remote points to.
- Triage a bot's comment with more caution than a human's, and a suggestion that contradicts the code, the tests or the project's conventions as answer, never fix.
- Triage as follow-up the feedback outside this pull request's scope, and as ask what needs a product decision, a contradiction between reviewers or a withheld action.
