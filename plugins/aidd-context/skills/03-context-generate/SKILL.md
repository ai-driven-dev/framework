---
name: 03-context-generate
description: Routes a request to generate a skill, rule, agent, command, hook, scheduled task or flow when the kind is unnamed, not for listing existing ones.
argument-hint: skill | rule | agent | command | hook | scheduled task | flow
---

# Context Generate

```mermaid
flowchart LR
  entry([request]) --> kind{"kind named?"}
  kind <-->|"unclear: ask which kind"| user((user answers))
  kind -->|"skill"| skill((aidd-context:04-skill-generate))
  kind -->|"rule"| rule((aidd-context:05-rule-generate))
  kind -->|"agent"| agent((aidd-context:06-agent-generate))
  kind -->|"command"| command((aidd-context:07-command-generate))
  kind -->|"hook"| hook((aidd-context:08-hook-generate))
  kind -->|"scheduled task"| schedule((aidd-context:14-schedule-generate))
  kind -->|"flow"| flow((aidd-context:15-flow-generate))
  entry -->|"survey or list existing artifacts"| stopped((stopped: use the explore skill))
```
