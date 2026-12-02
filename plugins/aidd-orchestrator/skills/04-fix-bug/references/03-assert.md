# Run the project gates

```mermaid
flowchart TD
  entry(["Task folder, candidate commit and regression proof."])
  prepare["Select a checkout at the candidate SHA"]
  assert["Invoke aidd-dev:03-assert on the committed SHA"]
  match["Verify the SHA, unchanged files and exact required commands in assert.md"]
  passed([All required gates pass on that SHA])
  correction-needed([Gate failed or candidate files changed])
  blocked([Required gate or evidence unavailable])
  entry --> prepare
  prepare --> assert
  assert -->|report-available| match
  assert -->|gate-unavailable| blocked
  match -->|pass-unchanged| passed
  match -->|fail-or-changed| correction-needed
  match -->|unverifiable| blocked
```

## Rules

- Use a clean checkout if gates or local edits can interfere with each other.
- Pass the shared task folder to Assert.
