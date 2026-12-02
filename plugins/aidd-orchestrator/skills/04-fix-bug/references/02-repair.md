# Repair the cause

```mermaid
flowchart TD
  entry(["Task folder, debug.md, review base, scope and any findings."])
  brief["Set the expected behavior, scope and proof in a brief"]
  reproduce["Capture the failing regression check"]
  fix["Apply the smallest correction and repeat the check"]
  commit["Commit scoped paths locally with aidd-vcs:01-commit auto"]
  candidate-ready([Commit SHA and regression proof])
  diagnosis-invalidated([Evidence contradicts the cause])
  needs-plan([Correction exceeds the brief])
  blocked([Required check or permitted commit unavailable])
  entry --> brief
  brief --> reproduce
  reproduce -->|reproduced| fix
  reproduce -->|contradicts-cause| diagnosis-invalidated
  reproduce -->|no-proof| blocked
  fix -->|regression-cleared| commit
  fix -->|scope-exceeded| needs-plan
  fix -->|contradicts-cause| diagnosis-invalidated
  fix -->|cannot-prove| blocked
  commit -->|candidate-verified| candidate-ready
  commit -->|cannot-commit| blocked
```

## Rules

- Use a dedicated fix branch and isolate unrelated staged changes.
- Stage only the correction and its regression tests.
- Use an executor when scope or isolation warrants it.
- Restart from the pre-fix state after a rejected diagnosis and preserve unrelated changes.
- Use observable before-and-after evidence when automation is unsuitable.
- Follow project commit policy and rerun the regression if a hook changes the fix.
