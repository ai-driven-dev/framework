---
name: 01-sdlc
description: Delivers a request end to end as a draft pull request, autonomous or supervised, when the user wants a change framed, built, reviewed and challenged.
argument-hint: request | interactive request
---

# Deliver a request end to end

```mermaid
flowchart TD
  entry(["Request, with interactive as its first word for a supervised run"])
  frame("references/01-frame.md")
  deliver("references/02-deliver.md")
  check("references/03-check.md")
  publish("references/04-publish.md")
  done([Draft pull request for the trusted outcome])
  decision([Decision requested from the user])
  stopped([Run stopped with what would resume it])
  entry --> frame
  frame -->|contract-ready| deliver
  frame -->|stopped| stopped
  deliver -->|candidate-committed| check
  deliver -->|contract-gap| frame
  deliver -->|stopped| stopped
  check -->|outcome-trusted| publish
  check -->|product-findings| frame
  check -->|implementation-findings| deliver
  check -->|decision-needed| decision
  check -->|stopped| stopped
  publish -->|published| done
  publish -->|stopped| stopped
```

## Transversal rules

- Read each phase on the route taken before acting in it, and invoke each capability it names, however small the change.
- Check that a named capability is available before invoking it.
- Delegate an agent call to the installed agent of that role, otherwise give the same brief to the host's default subagent.
- Decide the mode with [mode](references/mode.md) before Frame and keep it for the whole run.
- Pass the request, the contract and the task folder to every call, so each report lands in that folder.
- At a stopped or decision outcome, say what was withheld and what would resume the run.
