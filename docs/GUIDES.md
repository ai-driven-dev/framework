# Guides by goal

> [!TIP]
> Follow the steps in order, or jump to your goal.
> Dashed boxes are optional.

| Step | Goal |
| --- | --- |
| [1. Start](#1-start) | Join a project, start one, or look around |
| [2. Memory](#2-memory) | Give the AI a memory of the project |
| [3. Harness engineering](#3-harness-engineering) | Create skills, rules, agents, commands, hooks, flows and scheduled tasks |
| [4. Flows](#4-flows) | Build, fix, refactor, ship, plan, decide, verify |
| [5. Learn](#5-learn) | Keep what the work teaches you |
| [6. Update](#6-update) | Keep the memory and the plugins current |

## 1. Start

| Goal | Run |
| --- | --- |
| Join an existing project | `/aidd-context:00-onboard` |
| Start a new project | `/aidd-context:01-bootstrap` |
| Set up the Git repository | `/aidd-vcs:00-repo-init` |
| See what is installed, or which skill fits | `/aidd-context:11-explore` |
| Check your access to the project's services | `/aidd-context:13-access-check` |

## 2. Memory

| Goal | Run |
| --- | --- |
| Give the AI a memory of the project, or refresh it | `/aidd-context:02-project-memory` |

| Case | What happens |
| --- | --- |
| No bank yet | sets one up: shows its plan, writes once you answer |
| A bank exists | reviews every line against the code, shows the changes, writes only what you approve |
| You answer no | nothing is written, no tool is wired |
| Files every project gets | `project-brief.md`, `architecture.md`, `codebase-map.md`, `coding-assertions.md`, `testing.md`, `vcs.md`, `ecosystem.md` |
| Other files | one per capability the scan finds, such as `api.md` or `database.md` |
| `aidd_docs/README.md` | written when absent: what the AI knows and produces |
| Tools | each tool you tick gets the memory block in its context file; a refresh shows the wired ones ticked, and ticking another wires it |
| A file in the wrong place | offered a move to the bank root |
| A file under an older name, such as a separate design or infrastructure file | kept, and reviewed as its capability's file |
| A file you added yourself | left alone |
| Questions you leave unanswered | dropped: nothing is left for the team to fill in |
| Known limit | with a small model, a large bank may not get a full line-by-line review: use a medium model |
| More | [Concepts](CONCEPTS.md#project-memory) |

## 3. Harness engineering

| Create | Run |
| --- | --- |
| A skill | `/aidd-context:04-skill-generate` |
| A rule | `/aidd-context:05-rule-generate` |
| An agent | `/aidd-context:06-agent-generate` |
| A command | `/aidd-context:07-command-generate` |
| A hook | `/aidd-context:08-hook-generate` |
| A flow that chains skills and agents | `/aidd-context:15-flow-generate` |
| A scheduled task | `/aidd-context:14-schedule-generate` |
| Something, kind unknown | `/aidd-context:03-context-generate` |
| Follow a how-to sheet | `/aidd-context:12-cook` |

Bundled how-to sheets:

- [Connect your services](../plugins/aidd-context/skills/12-cook/assets/recipes/connect-services.md)
- [Token optimization](../plugins/aidd-context/skills/12-cook/assets/recipes/token-optimization.md)

## 4. Flows

### Change the code

| Goal | Run |
| --- | --- |
| Deliver a request end to end | `/aidd-orchestrator:01-sdlc` |
| Fix a bug, diagnosis to pull request | `/aidd-orchestrator:03-fix-bug` |
| Deliver a small, clear change | `/aidd-orchestrator:04-small-change` |
| Refactor code without changing its behavior | `/aidd-orchestrator:06-refactor` |
| Answer a pull request's review | `/aidd-orchestrator:05-answer-review` |
| Go step by step | The skills below, in order |

> [!NOTE]
> A flow stops for your approval (yellow). Start the request with `--auto` to skip the stops.

```mermaid
flowchart TD
  subgraph onboard["Onboarding"]
    direction TB
    start(["/aidd-context:00-onboard<br/>guides you through every step"])
    subgraph memory["Memory, once per project"]
      direction TB
      projectMemory["/aidd-context:02-project-memory"]
    end
    subgraph frame["Frame: write the contract and the plan"]
      direction TB
      request(["your request"]) --> ticket["/aidd-pm:01-ticket-info"] --> shadow["/aidd-refine:03-shadow-areas"] --> spec["/aidd-pm:04-spec"] --> approveContract(["approve the contract"]) --> plan["/aidd-dev:01-plan"] --> approvePlan(["approve the plan"])
    end
    subgraph deliver["Deliver: build"]
      direction TB
      implement["/aidd-dev:02-implement"] --> commit["/aidd-vcs:01-commit"]
    end
    subgraph check["Check: assert, then review and challenge together"]
      direction TB
      assert["/aidd-dev:03-assert"] --> review["/aidd-dev:05-review"] & challenge["/aidd-refine:02-challenge"] --> approveOutcome(["approve the outcome"]) --> pr["/aidd-vcs:02-pull-request"]
    end
    start --> memory --> frame --> deliver --> check
    check -. "findings" .-> deliver
  end

  classDef skill fill:#e9ddff,stroke:#8250df,color:#3b1d78
  classDef opt fill:#fff,stroke:#8250df,stroke-dasharray:4 3,color:#3b1d78
  classDef you fill:#fff8c5,stroke:#9a6700,color:#633c01
  classDef entry fill:#fff,stroke:#8250df,stroke-width:3px,color:#3b1d78
  classDef plain fill:#eaeef2,stroke:#57606a,color:#24292f
  class projectMemory,shadow,spec,plan,implement,assert,commit,review,challenge,pr skill
  class ticket opt
  class approveContract,approvePlan,approveOutcome you
  class request plain
  class start entry
  style onboard fill:none,stroke:#8250df,stroke-width:2px
  style memory fill:none,stroke:#8c959f
  style frame fill:none,stroke:#8c959f
  style deliver fill:none,stroke:#8c959f
  style check fill:none,stroke:#8c959f
```

### Commit and open a pull request

```mermaid
flowchart TD
  subgraph z0["Ship"]
    direction LR
    n0["/aidd-vcs:01-commit"] --> n1["/aidd-vcs:02-pull-request<br/><i>opens a draft</i>"] --> n2["/aidd-vcs:03-release-tag<br/><i>to cut a release</i>"]
  end
  classDef spec fill:#cff4fc,stroke:#0b7285,color:#0b4a57
  classDef specOpt fill:#ffffff,stroke:#0b7285,stroke-dasharray:4 3,color:#0b4a57
  classDef code fill:#e9ddff,stroke:#8250df,color:#3b1d78
  classDef codeOpt fill:#ffffff,stroke:#6f42c1,stroke-dasharray:4 3,color:#3b1d78
  classDef ship fill:#ffe1d1,stroke:#c2410c,color:#7a2606
  classDef shipOpt fill:#ffffff,stroke:#c2410c,stroke-dasharray:4 3,color:#7a2606
  classDef plain fill:#ddf4ff,stroke:#0969da,color:#0a3069
  classDef plainOpt fill:#ffffff,stroke:#0969da,stroke-dasharray:4 3,color:#0a3069
  class n0,n1 ship
  class n2 shipOpt
  style z0 fill:none,stroke:#8c959f
```

| Goal | Run |
| --- | --- |
| Create an issue | `/aidd-vcs:04-issue-create` |
| Resolve a merge or rebase conflict | `/aidd-vcs:05-resolve-conflict` |

### Run tasks in parallel

```mermaid
flowchart LR
  request(["Your request"]) --> batch["/aidd-dev:10-batch<br/><i>splits it into independent tasks</i>"]
  batch --> a["task A"] & b["task B"] & c["task C"]
  a & b & c --> summary(["One summary:<br/>task, status, result"])
  classDef code fill:#e9ddff,stroke:#8250df,color:#3b1d78
  classDef plain fill:#ddf4ff,stroke:#0969da,color:#0a3069
  class batch,a,b,c code
  class request,summary plain
```

### Plan the product

```mermaid
flowchart TD
  backlog(["/aidd-orchestrator:02-backlog<br/>triages, refines and orders it all"])
  subgraph define["Define"]
    direction TB
    brief["/aidd-pm:06-product-brief"] --> epic["/aidd-pm:07-epic"] --> stories["/aidd-pm:02-user-stories"]
    amigos["/aidd-pm:08-three-amigos<br/>refines an Epic or a Story"] -.-> epic
    amigos -.-> stories
  end
  subgraph specify["Specify"]
    direction TB
    prd["/aidd-pm:03-prd"] --> specDoc["/aidd-pm:04-spec"]
  end
  backlog --> define
  backlog --> specify
  classDef plan fill:#cff4fc,stroke:#0b7285,color:#0b4a57
  classDef side fill:#fff,stroke:#0b7285,stroke-dasharray:4 3,color:#0b4a57
  classDef entry fill:#fff,stroke:#0b7285,stroke-width:3px,color:#0b4a57
  class brief,epic,stories,prd,specDoc plan
  class amigos side
  class backlog entry
  style define fill:none,stroke:#8c959f
  style specify fill:none,stroke:#8c959f
```

| Goal | Run |
| --- | --- |
| Add a task, a defect or a spike to the backlog | `/aidd-pm:10-task`, `/aidd-pm:09-defect`, `/aidd-pm:05-spike` |
| Read a ticket | `/aidd-pm:01-ticket-info` |

### Understand and decide

| Goal | Run |
| --- | --- |
| Investigate a technical unknown | `/aidd-pm:05-spike`, then `/aidd-pm:10-task` or `/aidd-pm:04-spec` |
| Sharpen a vague idea | `/aidd-refine:01-brainstorm` |
| Challenge finished work and what it was asked to do | `/aidd-refine:02-challenge` |
| Find gaps in an idea, stories, a PRD or a spec | `/aidd-refine:03-shadow-areas` |
| Check the facts in a text | `/aidd-refine:04-fact-check` |
| Draw a diagram from a text | `/aidd-context:09-mermaid` |
| Audit a codebase, read-only | `/aidd-dev:04-audit` |
| Find a bug's cause, without fixing it | `/aidd-dev:08-debug` |

### Prove it works

| Goal | Run |
| --- | --- |
| Write tests, or find what is untested | `/aidd-dev:06-test` |
| Check a change in a browser, with video evidence | `/aidd-qa:01-acceptance-qa` |
| Start counting tokens (opt-in, local) | `/aidd-telemetry:00-init` |
| See what a task cost in tokens | `/aidd-telemetry:01-usage` |

## 5. Learn

| Goal | Run |
| --- | --- |
| Record a decision or a lesson | `/aidd-context:10-learn` |
| Review a finished conversation | `/aidd-refine:05-review-conversation` |

## 6. Update

| Goal | Run |
| --- | --- |
| Refresh the project memory: see [Memory](#2-memory) | `/aidd-context:02-project-memory` |
| Update the plugins | [Install guide](INSTALL.md#update) |

Every skill is described in the [catalog](CATALOG.md).
