# 04 - Challenge

```mermaid
flowchart TD
  entry(["Pushed SHA and spec.md"])
  challenge[["reviewer agent runs /aidd-refine:02-challenge on the SHA range for each Done-when met and no Non-goal of spec.md changed, hidden or removed, reporting nothing outside the ticket, into challenge.md"]]
  approve(("Wait for outcome approval"))
  clear([Outcome cleared])
  findings([Outcome findings])
  stopped([Spec wrong or challenge unavailable])
  entry --> challenge
  challenge -->|auto| clear
  challenge -->|interactive| approve
  challenge -->|findings| findings
  challenge -->|spec-wrong| stopped
  challenge -->|unavailable| stopped
  approve -->|approved| clear
  approve -->|refused| findings
  approve -->|refused-scope| stopped
```
