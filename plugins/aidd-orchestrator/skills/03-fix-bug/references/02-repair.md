# Repair the cause

```mermaid
flowchart TD
  entry(["Task folder, debug.md, review base, scope and any findings."])
  brief["Set the expected behavior, scope and proof in a brief"]
  repair[["executor agent captures the failing regression check, applies the smallest correction and repeats the check"]]
  commit[["/aidd-vcs:01-commit auto with the scoped paths"]]
  candidate-ready([Commit SHA and regression proof])
  diagnosis-invalidated([Evidence contradicts the cause])
  needs-plan([Correction exceeds the brief])
  blocked([Required check or permitted commit unavailable])
  entry --> brief
  brief --> repair
  repair -->|regression-cleared| commit
  repair -->|scope-exceeded| needs-plan
  repair -->|contradicts-cause| diagnosis-invalidated
  repair -->|no-proof| blocked
  commit -->|candidate-verified| candidate-ready
  commit -->|cannot-commit| blocked
```

## Rules

- Use a dedicated fix branch and isolate unrelated staged changes.
- Stage only the correction and its regression tests.
- Restart from the pre-fix state after a rejected diagnosis and preserve unrelated changes.
- Use observable before-and-after evidence when automation is unsuitable.
- Follow project commit policy and rerun the regression if a hook changes the fix.
