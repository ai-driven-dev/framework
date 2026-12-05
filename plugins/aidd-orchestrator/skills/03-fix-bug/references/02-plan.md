# Plan the correction

```mermaid
flowchart TD
  entry(["debug.md, task folder and the scope the fix exceeds."])
  plan[["/aidd-dev:01-plan from debug.md into the task folder"]]
  approve(("Wait for plan approval"))
  planned([Approved plan])
  blocked([Plan refused or not producible])
  entry --> plan
  plan -->|plan-written| approve
  plan -->|cannot-plan| blocked
  approve -->|approved| planned
  approve -->|refused| blocked
```
