# 01 - Frame

```mermaid
flowchart TD
  entry(["Refactor request, and any refusal handed back"])
  take["Take the request without its mode word"]
  report["Take an audit report path as the fix list"]
  branch["Branch off the base per the project's convention, unless already on this task's branch"]
  scope["Write the scope, the one axis (cleanup, performance or architecture) and the constraints into scope.md, then any refusal"]
  approve(("Wait for scope approval"))
  ready(["scope.md ready"])
  stopped(["Request empty, scope unfound or axis unclear"])
  entry --> take
  take -->|request| branch
  take -->|report| report
  take -->|empty| stopped
  report --> branch
  branch --> scope
  scope -->|framed| approve
  scope -->|unfound| stopped
  approve -->|auto| ready
  approve -->|approved| ready
  approve -->|refused| take
```

## Rules

- Name one axis, and stop on a request for more than one.
- Stop on a request that changes behavior or hardens security, and name the flow to use.
- An audit report's findings of the axis, with the pillar `code-quality` read as `cleanup`, are the scope.
