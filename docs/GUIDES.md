# Guides by goal

| Step | Goal |
| --- | --- |
| [1. Start](#1-start) | Join a project, start one, or look around |
| [2. Memory](#2-memory) | Give the AI a memory of the project |
| [3. Harness engineering](#3-harness-engineering) | Teach the AI your rules, tasks and checks |
| [4. Flows](#4-flows) | Hand over a whole journey: feature, bug, refactor, review, backlog |
| [5. Plan the product](#5-plan-the-product) | Write and read the backlog |
| [6. Refine and decide](#6-refine-and-decide) | Clear up an idea, a text or an unknown |
| [7. Build step by step](#7-build-step-by-step) | Run one development step, or several tasks at once |
| [8. Prove it works](#8-prove-it-works) | Test the code and show the result |
| [9. Learn](#9-learn) | Keep what the work teaches you |
| [10. Count tokens](#10-count-tokens) | See what a task cost |
| [11. Update](#11-update) | Keep the memory and the plugins current |

In the diagrams, blue is a skill, violet an agent, yellow waits for you, green is what you get, and a dashed box is optional.

## 1. Start

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 320, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart TD
  where(["<b>Where are you?</b>"]):::you
  where -->|"an existing project,<br/>or lost"| onboard["/aidd-context:00-onboard"]:::run
  where -->|"a new project"| bootstrap["/aidd-context:01-bootstrap"]:::run
  where -->|"just looking"| explore["/aidd-context:11-explore"]:::run
  onboard --> scan["Reads the project"]:::step --> next(["Shows the next step,<br/>and runs it if you say yes"]):::you
  next -.->|"until you stop"| scan
  bootstrap --> install(["INSTALL.md:<br/>the architecture you chose"]):::out
  explore --> list(["What is installed,<br/>and which skill fits"]):::out
  classDef run fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef opt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef out fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
```

Also: set up the Git repository with `/aidd-vcs:00-repo-init`, check your access to the project's services with `/aidd-context:13-access-check`.

## 2. Memory

`/aidd-context:02-project-memory` creates the memory the first time, and refreshes it after.

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 320, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart TD
  code["Your code and docs"]:::step --> read["<b>Read</b><br/>finds what is missing or stale"]:::run
  read --> ask(["<b>One message</b><br/>you pick the changes<br/>and answer the questions"]):::you
  ask -->|"approved"| write["<b>Write</b>"]:::run
  ask -->|"no"| nothing["Nothing is written"]:::step
  subgraph bank ["aidd_docs/memory/"]
    always(["<b>Every project</b><br/>project-brief · architecture<br/>codebase-map · coding-assertions<br/>testing · vcs · ecosystem"]):::out
    found(["<b>When the project has it</b><br/>api · database · ..."]):::out
  end
  write --> bank
  bank --> tools(["Loaded by each AI tool you tick,<br/>at every session"]):::out
  style bank fill:none,stroke:#8c959f
  classDef run fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef opt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef out fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
```

Files you added yourself are left alone. More in [Concepts](CONCEPTS.md#project-memory).

## 3. Harness engineering

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 320, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart LR
  need(["<b>What does the AI still miss?</b>"]):::you
  need -->|"a convention to follow"| rule["<b>Rule</b><br/>/aidd-context:05-rule-generate"]:::run
  need -->|"a task you repeat"| skill["<b>Skill</b><br/>/aidd-context:04-skill-generate"]:::run
  need -->|"a one-line shortcut"| command["<b>Command</b><br/>/aidd-context:07-command-generate"]:::run
  need -->|"a specialist"| agent["<b>Agent</b><br/>/aidd-context:06-agent-generate"]:::run
  need -->|"a check, every time"| hook["<b>Hook</b><br/>/aidd-context:08-hook-generate"]:::run
  need -->|"skills and agents to chain"| flow["<b>Flow</b><br/>/aidd-context:15-flow-generate"]:::run
  need -->|"a job at a set time"| schedule["<b>Scheduled task</b><br/>/aidd-context:14-schedule-generate"]:::run
  need -->|"not sure"| any["<b>It picks for you</b><br/>/aidd-context:03-context-generate"]:::run
  classDef run fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef opt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef out fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
```

`/aidd-context:12-cook` applies a how-to sheet, such as [connect your services](../plugins/aidd-context/skills/12-cook/assets/recipes/connect-services.md) or [token optimization](../plugins/aidd-context/skills/12-cook/assets/recipes/token-optimization.md).

## 4. Flows

| I want to | Run |
| --- | --- |
| [Refine an idea, a ticket or a file](#refine-an-idea-a-ticket-or-a-file) | `/aidd-orchestrator:07-refine` |
| [Design the UI](#design-the-ui) | `/aidd-orchestrator:08-design-system` |
| [Deliver a request end to end](#deliver-a-request-end-to-end) | `/aidd-orchestrator:01-sdlc` |
| [Fix a bug](#fix-a-bug) | `/aidd-orchestrator:03-fix-bug` |
| [Deliver a small change](#deliver-a-small-change) | `/aidd-orchestrator:04-small-change` |
| [Refactor](#refactor) | `/aidd-orchestrator:06-refactor` |
| [Handle pull request feedback](#handle-pull-request-feedback) | `/aidd-orchestrator:05-pull-request-feedback` |
| [Put the backlog in order](#put-the-backlog-in-order) | `/aidd-orchestrator:02-backlog` |

A flow stops for your approval. Start the request with `--auto` to skip the stops.

### Refine an idea, a ticket or a file

`/aidd-orchestrator:07-refine`: from vague to ready, for software or anything else. You approve the need, choose to keep, change or drop it, answer the questions, then approve the result.

<!--flow:07-refine:start-->

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 230, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart TD
  entry(["Idea, ticket or file"]):::ends
  subgraph save ["7. Save"]
    direction LR
    save-save["<b>executor agent</b><br/>writes refined.md over the source"]:::agent
  end
  subgraph check ["6. Check"]
    direction LR
    check-shadow["<b>reviewer agent</b><br/>/aidd-refine:03-shadow-areas"]:::agent
    check-challenge["<b>reviewer agent</b><br/>/aidd-refine:02-challenge"]:::agent
    check-approve(["You approve the final"]):::you
    check-shadow --> check-approve
    check-challenge --> check-approve
  end
  subgraph write ["5. Write"]
    direction LR
    write-split["Split it into Stories under their Epic, the existing one when there is one"]:::step
    write-write["Write the result"]:::step
    write-split --> write-write
  end
  subgraph assess ["4. Assess"]
    direction LR
    assess-product["<b>reviewer agent</b><br/>/aidd-refine:06-three-amigos<br/>as product"]:::agent
    assess-delivery["<b>reviewer agent</b><br/>/aidd-refine:06-three-amigos<br/>as delivery"]:::agent
    assess-quality["<b>reviewer agent</b><br/>/aidd-refine:06-three-amigos<br/>as quality"]:::agent
    assess-reconcile["<b>reviewer agent</b><br/>/aidd-refine:06-three-amigos"]:::agent
    assess-answer(["Wait for the blocking questions, each shown with the answer you would take or who settles it and when"]):::you
    assess-product --> assess-reconcile
    assess-delivery --> assess-reconcile
    assess-quality --> assess-reconcile
    assess-reconcile --> assess-answer
  end
  subgraph decide ["3. Decide"]
    direction LR
    decide-challenge["<b>reviewer agent</b><br/>/aidd-refine:02-challenge"]:::agent
    decide-choose(["Wait for the decision to keep, change or drop"]):::you
    decide-challenge --> decide-choose
  end
  subgraph clarify ["2. Clarify"]
    direction LR
    clarify-brainstorm["<b>executor agent</b><br/>/aidd-refine:01-brainstorm"]:::agent
    clarify-approve(["Wait for approval of the whole brief, shown with each answer you took"]):::you
    clarify-brainstorm --> clarify-approve
  end
  subgraph frame ["1. Frame"]
    direction LR
    frame-ticket["/aidd-pm:01-ticket-info"]:::skillOpt
    frame-explore["<b>explorer agent</b><br/>reads what the project already holds on the subject"]:::agent
    frame-ticket --> frame-explore
  end
  dropped(["Subject dropped, with its reason"]):::ends
  proposed(["Refinement proposed"]):::ends
  done(["Subject refined"]):::ends
  entry --> frame
  frame --> clarify
  clarify --> decide
  decide --> assess
  decide -. "changed" .-> clarify
  decide -. "dropped" .-> dropped
  assess --> write
  assess -. "dropped" .-> dropped
  write --> check
  check --> save
  check -. "findings" .-> write
  check -. "changed" .-> clarify
  check -. "proposed" .-> proposed
  save --> done
  save -. "refused" .-> check
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef skillOpt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef agentOpt fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef ends fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  style frame fill:none,stroke:#8c959f
  style clarify fill:none,stroke:#8c959f
  style decide fill:none,stroke:#8c959f
  style assess fill:none,stroke:#8c959f
  style write fill:none,stroke:#8c959f
  style check fill:none,stroke:#8c959f
  style save fill:none,stroke:#8c959f
```

<!--flow:07-refine:end-->

### Design the UI

`/aidd-orchestrator:08-design-system`: a need from brand to published screens, the design system alone, or whatever your design lacks. You approve the list of work, then judge what it designs. It needs the `aidd-ui` plugin and never touches your code. Use Sonnet or a larger model: smaller ones skip steps.

<!--flow:08-design-system:start-->

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 230, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart TD
  entry(["Design request"]):::ends
  subgraph review ["3. Review"]
    direction LR
    review-judge["/aidd-ui:06-review"]:::skill
    review-verdict(["Wait for the verdicts"]):::you
    review-judge --> review-verdict
  end
  subgraph design ["2. Design"]
    direction TB
    design-brand["/aidd-ui:01-brand"]:::skillOpt
    design-foundations["/aidd-ui:02-foundations"]:::skillOpt
    design-journeys["/aidd-ui:04-journeys"]:::skillOpt
    design-components["/aidd-ui:03-components"]:::skillOpt
    design-screens["/aidd-ui:05-screens"]:::skillOpt
    design-ask(["Wait for the answer the skill asks for"]):::you
    design-brand --> design-foundations
    design-brand --> design-journeys
    design-brand --> design-components
    design-brand --> design-screens
    design-brand --> design-ask
    design-foundations --> design-journeys
    design-foundations --> design-components
    design-foundations --> design-screens
    design-foundations --> design-ask
    design-journeys --> design-components
    design-journeys --> design-screens
    design-journeys --> design-ask
    design-components --> design-screens
    design-components --> design-ask
    design-screens --> design-ask
  end
  subgraph plan ["1. Plan"]
    direction LR
    plan-survey["<b>explorer agent</b><br/>reads aidd_docs/ui/ and the UI code"]:::agent
    plan-approve(["You approve the work list"]):::you
    plan-survey --> plan-approve
  end
  proposed(["Work list proposed"]):::ends
  done(["Design published"]):::ends
  open(["Design published in part"]):::ends
  entry --> plan
  plan --> design
  plan -. "auto" .-> proposed
  plan -. "empty" .-> done
  design --> review
  review --> done
  review -. "left" .-> design
  review -. "open" .-> open
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef skillOpt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef agentOpt fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef ends fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  style plan fill:none,stroke:#8c959f
  style design fill:none,stroke:#8c959f
  style review fill:none,stroke:#8c959f
```

<!--flow:08-design-system:end-->

### Deliver a request end to end

`/aidd-orchestrator:01-sdlc`: from a request or a ticket to a draft pull request. You approve the contract, the plan and the outcome.

<!--flow:01-sdlc:start-->

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 230, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart TD
  entry(["Request"]):::ends
  subgraph publish ["6. Publish"]
    direction LR
    publish-commit["/aidd-vcs:01-commit"]:::skill
    publish-pr["/aidd-vcs:02-pull-request"]:::skill
    publish-commit --> publish-pr
  end
  subgraph review ["5. Review"]
    direction LR
    review-review["<b>reviewer agent</b><br/>/aidd-dev:05-review"]:::agent
    review-challenge["<b>reviewer agent</b><br/>/aidd-refine:02-challenge"]:::agent
    review-approve(["You approve the outcome"]):::you
    review-review --> review-approve
    review-challenge --> review-approve
  end
  subgraph assert ["4. Assert"]
    direction LR
    assert-assert["<b>validator agent</b><br/>/aidd-dev:03-assert"]:::agent
  end
  subgraph deliver ["3. Deliver"]
    direction LR
    deliver-build["<b>executor agent</b><br/>/aidd-dev:02-implement<br/>/aidd-vcs:01-commit"]:::agent
  end
  subgraph plan ["2. Plan"]
    direction LR
    plan-plan["/aidd-dev:01-plan"]:::skill
    plan-approve(["You approve the plan"]):::you
    plan-plan --> plan-approve
  end
  subgraph frame ["1. Frame"]
    direction TB
    frame-ticket["/aidd-pm:01-ticket-info"]:::skillOpt
    frame-shadow["/aidd-refine:03-shadow-areas"]:::skill
    frame-spec["/aidd-pm:04-spec"]:::skill
    frame-approve(["You approve the contract"]):::you
    frame-ticket --> frame-shadow
    frame-shadow --> frame-spec
    frame-spec --> frame-approve
  end
  done(["Draft pull request"]):::ends
  entry --> frame
  frame --> plan
  plan --> deliver
  deliver --> assert
  assert --> review
  assert -. "findings" .-> deliver
  review --> publish
  review -. "findings" .-> deliver
  publish --> done
  publish -. "hook" .-> deliver
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef skillOpt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef agentOpt fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef ends fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  style frame fill:none,stroke:#8c959f
  style plan fill:none,stroke:#8c959f
  style deliver fill:none,stroke:#8c959f
  style assert fill:none,stroke:#8c959f
  style review fill:none,stroke:#8c959f
  style publish fill:none,stroke:#8c959f
```

<!--flow:01-sdlc:end-->

### Fix a bug

`/aidd-orchestrator:03-fix-bug`: the cause is proven before any code changes. You approve the diagnosis and the outcome, and the plan when the fix is large.

<!--flow:03-fix-bug:start-->

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 230, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart TD
  entry(["Bug report"]):::ends
  subgraph publish ["6. Publish"]
    direction LR
    publish-commit["/aidd-vcs:01-commit"]:::skill
    publish-pr["/aidd-vcs:02-pull-request"]:::skill
    publish-commit --> publish-pr
  end
  subgraph review ["5. Review"]
    direction LR
    review-review["<b>reviewer agent</b><br/>/aidd-dev:05-review"]:::agent
    review-approve(["You approve the outcome"]):::you
    review-review --> review-approve
  end
  subgraph assert ["4. Assert"]
    direction LR
    assert-assert["<b>validator agent</b><br/>/aidd-dev:03-assert"]:::agent
  end
  subgraph deliver ["3. Deliver"]
    direction LR
    deliver-build["<b>executor agent</b><br/>/aidd-dev:02-implement<br/>/aidd-vcs:01-commit"]:::agent
  end
  subgraph plan ["2. Plan"]
    direction LR
    plan-plan["/aidd-dev:01-plan"]:::skill
    plan-approve(["You approve the plan"]):::you
    plan-plan --> plan-approve
  end
  subgraph frame ["1. Frame"]
    direction LR
    frame-ticket["/aidd-pm:01-ticket-info"]:::skillOpt
    frame-debug["/aidd-dev:08-debug"]:::skill
    frame-approve(["You approve the diagnosis"]):::you
    frame-ticket --> frame-debug
    frame-debug --> frame-approve
  end
  done(["Draft pull request"]):::ends
  entry --> frame
  frame --> plan
  frame -. "small" .-> deliver
  plan --> deliver
  deliver --> assert
  assert --> review
  assert -. "findings" .-> deliver
  review --> publish
  review -. "findings" .-> deliver
  publish --> done
  publish -. "hook" .-> deliver
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef skillOpt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef agentOpt fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef ends fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  style frame fill:none,stroke:#8c959f
  style plan fill:none,stroke:#8c959f
  style deliver fill:none,stroke:#8c959f
  style assert fill:none,stroke:#8c959f
  style review fill:none,stroke:#8c959f
  style publish fill:none,stroke:#8c959f
```

<!--flow:03-fix-bug:end-->

### Deliver a small change

`/aidd-orchestrator:04-small-change`: a clear change that needs no plan. You approve what is understood, then the outcome.

<!--flow:04-small-change:start-->

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 230, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart TD
  entry(["Change request"]):::ends
  subgraph publish ["5. Publish"]
    direction LR
    publish-commit["/aidd-vcs:01-commit"]:::skill
    publish-pr["/aidd-vcs:02-pull-request"]:::skill
    publish-commit --> publish-pr
  end
  subgraph review ["4. Review"]
    direction LR
    review-review["<b>reviewer agent</b><br/>/aidd-dev:05-review"]:::agent
    review-approve(["You approve the outcome"]):::you
    review-review --> review-approve
  end
  subgraph assert ["3. Assert"]
    direction LR
    assert-assert["<b>validator agent</b><br/>/aidd-dev:03-assert"]:::agent
  end
  subgraph deliver ["2. Deliver"]
    direction LR
    deliver-build["<b>executor agent</b><br/>makes the change of source.md<br/>/aidd-vcs:01-commit"]:::agent
  end
  subgraph frame ["1. Frame"]
    direction LR
    frame-ticket["/aidd-pm:01-ticket-info"]:::skillOpt
    frame-approve(["You approve the source"]):::you
    frame-ticket --> frame-approve
  end
  done(["Draft pull request"]):::ends
  entry --> frame
  frame --> deliver
  deliver --> assert
  assert --> review
  assert -. "findings" .-> deliver
  review --> publish
  review -. "findings" .-> deliver
  publish --> done
  publish -. "hook" .-> deliver
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef skillOpt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef agentOpt fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef ends fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  style frame fill:none,stroke:#8c959f
  style deliver fill:none,stroke:#8c959f
  style assert fill:none,stroke:#8c959f
  style review fill:none,stroke:#8c959f
  style publish fill:none,stroke:#8c959f
```

<!--flow:04-small-change:end-->

### Refactor

`/aidd-orchestrator:06-refactor`: today's behavior is pinned by tests first, so the refactor cannot change it.

<!--flow:06-refactor:start-->

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 230, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart TD
  entry(["Refactor request"]):::ends
  subgraph publish ["7. Publish"]
    direction LR
    publish-commit["/aidd-vcs:01-commit"]:::skill
    publish-pr["/aidd-vcs:02-pull-request"]:::skill
    publish-commit --> publish-pr
  end
  subgraph review ["6. Review"]
    direction LR
    review-review["<b>reviewer agent</b><br/>/aidd-dev:05-review"]:::agent
    review-approve(["You approve the outcome"]):::you
    review-review --> review-approve
  end
  subgraph assert ["5. Assert"]
    direction LR
    assert-assert["<b>validator agent</b><br/>/aidd-dev:03-assert"]:::agent
  end
  subgraph deliver ["4. Deliver"]
    direction LR
    deliver-build["<b>executor agent</b><br/>/aidd-dev:02-implement<br/>/aidd-vcs:01-commit"]:::agent
  end
  subgraph pin ["3. Pin"]
    direction LR
    pin-pin["<b>executor agent</b><br/>/aidd-dev:06-test<br/>/aidd-vcs:01-commit"]:::agent
  end
  subgraph plan ["2. Plan"]
    direction LR
    plan-plan["/aidd-dev:01-plan"]:::skill
    plan-approve(["You approve the plan"]):::you
    plan-plan --> plan-approve
  end
  subgraph frame ["1. Frame"]
    direction TB
    frame-report["Take the audit report as the fix list"]:::step
    frame-branch["Branch off the base per the project's convention, unless already on this task's branch"]:::step
    frame-scope["Write the scope, the one axis (cleanup, performance or architecture) and the constraints into scope.md, then any refusal"]:::step
    frame-approve(["You approve the scope"]):::you
    frame-report --> frame-branch
    frame-branch --> frame-scope
    frame-scope --> frame-approve
  end
  done(["Draft pull request"]):::ends
  entry --> frame
  frame --> plan
  plan --> pin
  pin --> deliver
  deliver --> assert
  assert --> review
  assert -. "findings" .-> deliver
  review --> publish
  review -. "findings" .-> deliver
  publish --> done
  publish -. "hook" .-> deliver
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef skillOpt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef agentOpt fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef ends fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  style frame fill:none,stroke:#8c959f
  style plan fill:none,stroke:#8c959f
  style pin fill:none,stroke:#8c959f
  style deliver fill:none,stroke:#8c959f
  style assert fill:none,stroke:#8c959f
  style review fill:none,stroke:#8c959f
  style publish fill:none,stroke:#8c959f
```

<!--flow:06-refactor:end-->

### Handle pull request feedback

`/aidd-orchestrator:05-pull-request-feedback`: every comment of a pull request is sorted, fixed or answered, then replied to on its thread. Only large fixes get a plan.

<!--flow:05-pull-request-feedback:start-->

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 230, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart TD
  entry(["Pull request with review feedback"]):::ends
  subgraph publish ["6. Publish"]
    direction LR
    publish-reply["/aidd-vcs:06-answer-comments"]:::skill
  end
  subgraph review ["5. Review"]
    direction LR
    review-review["<b>reviewer agent</b><br/>/aidd-dev:05-review"]:::agent
    review-approve(["You approve the outcome"]):::you
    review-review --> review-approve
  end
  subgraph assert ["4. Assert"]
    direction LR
    assert-assert["<b>validator agent</b><br/>/aidd-dev:03-assert"]:::agent
  end
  subgraph deliver ["3. Deliver"]
    direction LR
    deliver-merge["/aidd-vcs:05-resolve-conflict"]:::skillOpt
    deliver-merged["/aidd-vcs:01-commit"]:::skillOpt
    deliver-build["<b>executor agent</b><br/>/aidd-dev:02-implement<br/>/aidd-vcs:01-commit"]:::agent
    deliver-merge --> deliver-merged
    deliver-merged --> deliver-build
  end
  subgraph plan ["2. Plan"]
    direction LR
    plan-plan["/aidd-dev:01-plan"]:::skill
    plan-approve(["You approve the plan"]):::you
    plan-plan --> plan-approve
  end
  subgraph collect ["1. Collect"]
    direction TB
    collect-branch["Check out the pull request's branch"]:::step
    collect-read["Read its unresolved review threads, general comments, CI status and conflict with the base"]:::step
    collect-group["Write the comments grouped by defect, or none, each group with its triage and evidence,"]:::step
    collect-approve(["You approve the triage"]):::you
    collect-branch --> collect-read
    collect-read --> collect-group
    collect-group --> collect-approve
  end
  done(["Every thread answered"]):::ends
  entry --> collect
  collect --> plan
  collect -. "small" .-> deliver
  collect -. "answers only" .-> publish
  collect -. "empty" .-> done
  plan --> deliver
  deliver --> assert
  assert --> review
  assert -. "findings" .-> deliver
  review --> publish
  review -. "findings" .-> deliver
  publish --> done
  publish -. "hook, ci red" .-> deliver
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef skillOpt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef agentOpt fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef ends fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  style collect fill:none,stroke:#8c959f
  style plan fill:none,stroke:#8c959f
  style deliver fill:none,stroke:#8c959f
  style assert fill:none,stroke:#8c959f
  style review fill:none,stroke:#8c959f
  style publish fill:none,stroke:#8c959f
```

<!--flow:05-pull-request-feedback:end-->

### Put the backlog in order

`/aidd-orchestrator:02-backlog`: sorts, cleans and orders the whole backlog, and prepares the next items. Nothing is written until you approve the changes.

<!--flow:02-backlog:start-->

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 230, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart TD
  entry(["Backlog request"]):::ends
  subgraph verify ["6. Verify"]
    direction LR
    verify-verify["<b>validator agent</b><br/>compares the backlog with changes.md and applied.md"]:::agent
  end
  subgraph apply ["5. Apply"]
    direction LR
    apply-apply["<b>executor agent</b><br/>runs each change of changes.md not yet applied"]:::agent
  end
  subgraph decide ["4. Decide"]
    direction LR
    decide-order["Order the backlog by the method of aidd_docs/memory/backlog.md"]:::step
    decide-write["Write every change from proposals.md, refinement.md, the order and any refusal of applied.md"]:::step
    decide-approve(["You approve the change set"]):::you
    decide-order --> decide-write
    decide-write --> decide-approve
  end
  subgraph refine ["3. Refine"]
    direction LR
    refine-product["<b>reviewer agent</b><br/>/aidd-refine:06-three-amigos<br/>as product"]:::agentOpt
    refine-delivery["<b>reviewer agent</b><br/>/aidd-refine:06-three-amigos<br/>as delivery"]:::agentOpt
    refine-quality["<b>reviewer agent</b><br/>/aidd-refine:06-three-amigos<br/>as quality"]:::agentOpt
    refine-reconcile["/aidd-refine:06-three-amigos"]:::skillOpt
    refine-challenge["<b>reviewer agent</b><br/>/aidd-refine:02-challenge"]:::agentOpt
    refine-product --> refine-reconcile
    refine-delivery --> refine-reconcile
    refine-quality --> refine-reconcile
    refine-reconcile --> refine-challenge
  end
  subgraph triage ["2. Triage"]
    direction TB
    triage-classify["Classify each item added since the last session as an Epic, Story, Task, Spike, Defect or duplicate"]:::step
    triage-health["Check the backlog for duplicates, dead items, items with no type or parent, and broken relations"]:::step
    triage-write["Write each proposal, grouped by kind, and the items kept for this sprint"]:::step
    triage-approve(["You approve the triage"]):::you
    triage-classify --> triage-health
    triage-health --> triage-write
    triage-write --> triage-approve
  end
  subgraph collect ["1. Collect"]
    direction LR
    collect-read["<b>explorer agent</b><br/>reads the backlog the aidd-pm skills write"]:::agent
  end
  proposed(["Changes proposed"]):::ends
  done(["Backlog updated"]):::ends
  open(["Backlog updated, findings open"]):::ends
  entry --> collect
  collect --> triage
  triage --> refine
  refine --> decide
  decide --> apply
  decide -. "auto" .-> proposed
  decide -. "empty" .-> done
  apply --> verify
  apply -. "refused" .-> decide
  verify --> done
  verify -. "findings" .-> apply
  verify -. "repeated" .-> open
  classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef skillOpt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  classDef agentOpt fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef ends fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  style collect fill:none,stroke:#8c959f
  style triage fill:none,stroke:#8c959f
  style refine fill:none,stroke:#8c959f
  style decide fill:none,stroke:#8c959f
  style apply fill:none,stroke:#8c959f
  style verify fill:none,stroke:#8c959f
```

<!--flow:02-backlog:end-->

## 5. Plan the product

```mermaid
flowchart TD
  backlog(["/aidd-orchestrator:02-backlog<br/>triages, refines and orders it all"])
  subgraph define["Define"]
    direction TB
    brief["/aidd-pm:06-product-brief"] --> epic["/aidd-pm:07-epic"] --> stories["/aidd-pm:02-user-stories"]
    amigos["/aidd-refine:06-three-amigos<br/>worth it, feasible, provable?"] -.-> epic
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

### Add to the backlog

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 320, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart LR
  need(["<b>What do you want to add?</b>"]):::you
  need -->|"value for a user"| story["/aidd-pm:02-user-stories"]:::run
  need -->|"work with no user value of its own"| task["/aidd-pm:10-task"]:::run
  need -->|"something broken"| defect["/aidd-pm:09-defect"]:::run
  need -->|"a question that blocks"| spike["/aidd-pm:05-spike"]:::run
  story & task & defect & spike --> ok(["You approve the item"]):::you --> backlog(["Your backlog"]):::out
  classDef run fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef opt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef out fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
```

### Read a ticket

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 320, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart LR
  id(["A ticket number"]):::step --> info["/aidd-pm:01-ticket-info"]:::run --> shown(["Its fields, from your ticketing tool"]):::out
  classDef run fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef opt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef out fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
```

## 6. Refine and decide

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 320, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart LR
  have(["<b>What do you have?</b>"]):::you
  have -->|"a vague idea"| brainstorm["/aidd-refine:01-brainstorm<br/><i>asks until it is clear</i>"]:::run --> brief(["An approved brief"]):::out
  have -->|"an idea or a ticket to commit to"| amigos["/aidd-refine:06-three-amigos<br/><i>is it worth it, feasible, provable?</i>"]:::run --> views(["What to settle first"]):::out
  have -->|"a written spec or story"| shadow["/aidd-refine:03-shadow-areas<br/><i>looks for what it leaves unsaid</i>"]:::run --> gaps(["Questions, then your<br/>answers written in"]):::out
  have -->|"an idea, a plan or finished work"| challenge["/aidd-refine:02-challenge<br/><i>tries to break it</i>"]:::run --> report(["What breaks it"]):::out
  have -->|"a text with facts"| fact["/aidd-refine:04-fact-check<br/><i>checks each claim</i>"]:::run --> sourced(["The text, with its sources"]):::out
  have -->|"a technical unknown"| spike["/aidd-pm:05-spike<br/><i>collects evidence</i>"]:::run --> answer(["An answer to decide on"]):::out
  have -->|"a text to picture"| mermaid["/aidd-context:09-mermaid"]:::run --> picture(["A diagram"]):::out
  classDef run fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef opt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef out fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
```

## 7. Build step by step

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 320, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart TD
  plan["/aidd-dev:01-plan"]:::run --> implement["/aidd-dev:02-implement"]:::run --> assert["/aidd-dev:03-assert"]:::run --> review["/aidd-dev:05-review"]:::run
  review -.->|"findings"| implement
  review --> commit["/aidd-vcs:01-commit"]:::run --> pr["/aidd-vcs:02-pull-request"]:::run --> draft(["A draft pull request"]):::out
  draft -.-> tag["/aidd-vcs:03-release-tag"]:::opt
  classDef run fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef opt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef out fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
```

| Also | Run |
| --- | --- |
| Find a bug's cause, without fixing it | `/aidd-dev:08-debug` |
| Audit a codebase, read-only | `/aidd-dev:04-audit` |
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

## 8. Prove it works

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 320, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart LR
  prove(["<b>What do you want to prove?</b>"]):::you
  prove -->|"the code behaves"| test["/aidd-dev:06-test<br/><i>lists what is untested, tests it from its stated expectation</i>"]:::run --> green(["Tests that pass"]):::out
  prove -->|"a user can do it"| qa["/aidd-qa:01-acceptance-qa<br/><i>plays the acceptance criteria in a browser</i>"]:::run --> video(["Short videos on the pull request"]):::out
  classDef run fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef opt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef out fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
```

## 9. Learn

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 320, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart TD
  source["A task, a diff or a review"]:::step --> learn["<b>/aidd-context:10-learn</b><br/>finds the lessons the project does not hold yet"]:::run
  learn --> decide(["You keep, change or skip each one"]):::you
  decide -->|"a fact, a convention, a pitfall"| memory(["<b>Memory or docs</b><br/>added to the file on that subject"]):::out
  decide -->|"a choice and its alternatives"| record(["<b>Decision record</b><br/>aidd_docs/memory/internal/decisions/"]):::out
  decide -->|"something to enforce or automate"| harness(["<b>Harness</b><br/>a new rule, skill, agent, command or hook"]):::out
  memory & record & harness --> commit["<b>/aidd-vcs:01-commit</b><br/>versioned like your code"]:::run
  commit --> team(["The whole team has it<br/>once merged"]):::out
  classDef run fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef opt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef out fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
```

To see where a finished conversation lost time or tokens, run `/aidd-refine:05-review-conversation`.

## 10. Count tokens

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 320, "rankSpacing": 34, "nodeSpacing": 22}}}%%
flowchart LR
  start["/aidd-telemetry:00-init<br/><i>once, opt-in</i>"]:::run --> count["Counts each session,<br/>on your machine"]:::step --> usage["/aidd-telemetry:01-usage"]:::run --> cost(["What each task cost"]):::out
  classDef run fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef opt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4
  classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
  classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A
  classDef out fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
```

## 11. Update

| Goal | Run |
| --- | --- |
| Refresh the [memory](#2-memory) | `/aidd-context:02-project-memory` |
| Update the plugins | [Install guide](INSTALL.md#update) |

Every skill is described in the [catalog](CATALOG.md).
