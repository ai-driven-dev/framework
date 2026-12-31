# 01 - Collect

```mermaid
flowchart TD
  entry(["Pull request, and any refusal handed back"])
  branch["Check out the pull request's branch"]
  read["Read its unresolved review threads, general comments, CI status and conflict with the base"]
  group["Write the comments grouped by defect, or none, each group with its triage and evidence, into triage.md"]
  open["An open group, a red CI or a conflict"]
  approve(("Wait for triage approval"))
  size["Size of the fixes in triage.md"]
  triaged(["triage.md ready to plan"])
  small(["triage.md ready to fix"])
  answers-only(["Only answers to give"])
  empty(["Nothing to answer"])
  stopped(["Pull request unreachable or refused"])
  entry --> branch
  branch -->|checked-out| read
  branch -->|failed| stopped
  read -->|read| group
  read -->|unreachable| stopped
  group --> open
  open -->|feedback| approve
  open -->|nothing| empty
  approve -->|auto| size
  approve -->|approved| size
  approve -->|refused| group
  size -->|none| answers-only
  size -->|small| small
  size -->|large| triaged
  classDef input fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
  classDef wait fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef stop fill:#F8FAFC,stroke:#94A3B8,color:#334155
  class entry input
  class triaged,small,answers-only,empty success
  class branch,read,group,open,size step
  class approve wait
  class stopped stop
```

## Rules

- Record in triage.md the pull request's head commit before any fix, and take the commit range of every later phase from it, or from the base merge when deliver makes one, to the branch tip, so assert and review judge only this run's fixes.
- Reach the pull request through the VCS tool `aidd_docs/memory/vcs.md` names, else the one the remote points to.
- Triage each group as fix, answer, ask or follow-up, blockers first.
- Triage a suggestion that contradicts the code, the tests or the project's conventions as answer, never fix.
- Triage as follow-up the feedback outside this pull request's scope, and as ask what needs a product decision, a contradiction between reviewers or a withheld action.
- Count the fixes as large when they touch more than one module, change a public contract or come with a conflict, and show their size with the triage for the user to overrule.
