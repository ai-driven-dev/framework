# aidd-context catalog

Auto-generated index of skills, agents, references and assets shipped by the `aidd-context` plugin.

> This file is automatically updated by the `scripts/summarize-markdown.js` script.

## Table of Contents

- [`.claude-plugin`](#claude-plugin)
- [`hooks`](#hooks)
  - [`hooks/lib`](#hookslib)
- [`skills`](#skills)
  - [`skills/00-onboard`](#skills00-onboard)
  - [`skills/01-bootstrap`](#skills01-bootstrap)
  - [`skills/02-project-memory`](#skills02-project-memory)
  - [`skills/03-context-generate`](#skills03-context-generate)
  - [`skills/04-skill-generate`](#skills04-skill-generate)
  - [`skills/05-rule-generate`](#skills05-rule-generate)
  - [`skills/06-agent-generate`](#skills06-agent-generate)
  - [`skills/07-command-generate`](#skills07-command-generate)
  - [`skills/08-hook-generate`](#skills08-hook-generate)
  - [`skills/09-mermaid`](#skills09-mermaid)
  - [`skills/10-learn`](#skills10-learn)
  - [`skills/11-explore`](#skills11-explore)
  - [`skills/12-cook`](#skills12-cook)
  - [`skills/13-access-check`](#skills13-access-check)
  - [`skills/14-schedule-generate`](#skills14-schedule-generate)
  - [`skills/15-flow-generate`](#skills15-flow-generate)

---

### `.claude-plugin`

| File |
|------|
| [plugin.json](.claude-plugin/plugin.json) |

### `hooks`

| File |
|------|
| [artifacts.cjs](hooks/artifacts.cjs) |
| [artifacts.messages.json](hooks/artifacts.messages.json) |
| [hooks.json](hooks/hooks.json) |
| [memory.cjs](hooks/memory.cjs) |
| [memory.messages.json](hooks/memory.messages.json) |

#### `hooks/lib`

| File |
|------|
| [hook-state.cjs](hooks/lib/hook-state.cjs) |
| [host.cjs](hooks/lib/host.cjs) |
| [lost-lines.cjs](hooks/lib/lost-lines.cjs) |
| [markdown.cjs](hooks/lib/markdown.cjs) |

### `skills`

#### `skills/00-onboard`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-scan.md](skills/00-onboard/actions/01-scan.md) | - |
| `actions` | [02-assess.md](skills/00-onboard/actions/02-assess.md) | - |
| `actions` | [03-present.md](skills/00-onboard/actions/03-present.md) | - |
| `actions` | [04-run.md](skills/00-onboard/actions/04-run.md) | - |
| `assets` | [banner.txt](skills/00-onboard/assets/banner.txt) | - |
| `assets` | [report.md](skills/00-onboard/assets/report.md) | - |
| `references` | [flow.md](skills/00-onboard/references/flow.md) | - |
| `scripts` | [detect-hosts.cjs](skills/00-onboard/scripts/detect-hosts.cjs) | - |
| `-` | [SKILL.md](skills/00-onboard/SKILL.md) | `Guide a project's journey through AIDD, from first setup to shipping a feature. Use when the user says onboard me, where do I start, or what to do next. Not for listing every installed surface.` |

#### `skills/01-bootstrap`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-gather-needs.md](skills/01-bootstrap/actions/01-gather-needs.md) | - |
| `actions` | [02-propose-candidates.md](skills/01-bootstrap/actions/02-propose-candidates.md) | - |
| `actions` | [03-audit-candidates.md](skills/01-bootstrap/actions/03-audit-candidates.md) | - |
| `actions` | [04-pick-and-design.md](skills/01-bootstrap/actions/04-pick-and-design.md) | - |
| `actions` | [05-write-install-md.md](skills/01-bootstrap/actions/05-write-install-md.md) | - |
| `assets` | [checklist.md](skills/01-bootstrap/assets/checklist.md) | - |
| `assets` | [install-template.md](skills/01-bootstrap/assets/install-template.md) | - |
| `references` | [stack-heuristics.md](skills/01-bootstrap/references/stack-heuristics.md) | - |
| `-` | [SKILL.md](skills/01-bootstrap/SKILL.md) | `Design and validate a new SaaS's architecture into an INSTALL.md via Q&A and stack comparison. Use when the user starts a project, chooses a stack, or picks an architecture pattern. Not for editing an existing stack or scaffolding code.` |

#### `skills/02-project-memory`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-read.md](skills/02-project-memory/actions/01-read.md) | - |
| `actions` | [02-write.md](skills/02-project-memory/actions/02-write.md) | - |
| `actions` | [03-wire.md](skills/02-project-memory/actions/03-wire.md) | - |
| `references` | [capabilities.md](skills/02-project-memory/references/capabilities.md) | - |
| `references` | [ecosystem-signals.md](skills/02-project-memory/references/ecosystem-signals.md) | - |
| `references` | [memory-rules.md](skills/02-project-memory/references/memory-rules.md) | - |
| `references` | [reading-sources.md](skills/02-project-memory/references/reading-sources.md) | - |
| `references` | [review-protocol.md](skills/02-project-memory/references/review-protocol.md) | - |
| `references` | [tools.md](skills/02-project-memory/references/tools.md) | - |
| `scripts` | [project-memory.cjs](skills/02-project-memory/scripts/project-memory.cjs) | - |
| `-` | [SKILL.md](skills/02-project-memory/SKILL.md) | `Set up, refresh or wire the project memory of its architecture, conventions and decisions into your AI tools. Use for any project memory request, even a bare "check". Not for one-file edits.` |

#### `skills/03-context-generate`

| File | Description |
|------|---|
| [SKILL.md](skills/03-context-generate/SKILL.md) | `Routes a request to generate a skill, rule, agent, command, hook, scheduled task or flow when the kind is unnamed, not for listing existing ones.` |

#### `skills/04-skill-generate`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-scope.md](skills/04-skill-generate/actions/01-scope.md) | - |
| `actions` | [02-plan.md](skills/04-skill-generate/actions/02-plan.md) | - |
| `actions` | [03-write.md](skills/04-skill-generate/actions/03-write.md) | - |
| `actions` | [04-validate.md](skills/04-skill-generate/actions/04-validate.md) | - |
| `assets` | [action-template.md](skills/04-skill-generate/assets/action-template.md) | - |
| `assets` | [scope-frame.md](skills/04-skill-generate/assets/scope-frame.md) | - |
| `assets` | [skill-plan.md](skills/04-skill-generate/assets/skill-plan.md) | - |
| `assets` | [skill-template.md](skills/04-skill-generate/assets/skill-template.md) | `{{description}}` |
| `assets` | [validation-report.md](skills/04-skill-generate/assets/validation-report.md) | - |
| `references` | [hosts.md](skills/04-skill-generate/references/hosts.md) | - |
| `references` | [naming.md](skills/04-skill-generate/references/naming.md) | - |
| `references` | [runtime-validation.md](skills/04-skill-generate/references/runtime-validation.md) | - |
| `references` | [skill-authoring.md](skills/04-skill-generate/references/skill-authoring.md) | - |
| `references` | [skill-tree.md](skills/04-skill-generate/references/skill-tree.md) | - |
| `references` | [writer.md](skills/04-skill-generate/references/writer.md) | - |
| `scripts` | [contract.json](skills/04-skill-generate/scripts/contract.json) | - |
| `scripts` | [scaffold-skill.cjs](skills/04-skill-generate/scripts/scaffold-skill.cjs) | - |
| `scripts` | [validate-skill.cjs](skills/04-skill-generate/scripts/validate-skill.cjs) | - |
| `scripts` | [write-skill.cjs](skills/04-skill-generate/scripts/write-skill.cjs) | - |
| `-` | [SKILL.md](skills/04-skill-generate/SKILL.md) | `Creates or updates a skill across the host AI tools, when the user wants to create a skill, or to refactor, rewrite or reformat an existing one.` |

#### `skills/05-rule-generate`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-frame.md](skills/05-rule-generate/actions/01-frame.md) | - |
| `actions` | [02-draft.md](skills/05-rule-generate/actions/02-draft.md) | - |
| `actions` | [03-plan.md](skills/05-rule-generate/actions/03-plan.md) | - |
| `actions` | [04-write.md](skills/05-rule-generate/actions/04-write.md) | - |
| `assets` | [rule-plan.md](skills/05-rule-generate/assets/rule-plan.md) | - |
| `assets` | [rule-report.md](skills/05-rule-generate/assets/rule-report.md) | - |
| `assets` | [rule-template.md](skills/05-rule-generate/assets/rule-template.md) | `{{when the rule applies, one line}}` |
| `references` | [hosts.md](skills/05-rule-generate/references/hosts.md) | - |
| `references` | [policy-discovery.md](skills/05-rule-generate/references/policy-discovery.md) | - |
| `references` | [rule-assessment.md](skills/05-rule-generate/references/rule-assessment.md) | - |
| `references` | [rule-authoring.md](skills/05-rule-generate/references/rule-authoring.md) | - |
| `references` | [writer.md](skills/05-rule-generate/references/writer.md) | - |
| `scripts` | [agents-index.cjs](skills/05-rule-generate/scripts/agents-index.cjs) | - |
| `scripts` | [contract.json](skills/05-rule-generate/scripts/contract.json) | - |
| `scripts` | [instruction-config.cjs](skills/05-rule-generate/scripts/instruction-config.cjs) | - |
| `scripts` | [legacy-formats.cjs](skills/05-rule-generate/scripts/legacy-formats.cjs) | - |
| `scripts` | [rule-hosts.cjs](skills/05-rule-generate/scripts/rule-hosts.cjs) | - |
| `scripts` | [rule-project.cjs](skills/05-rule-generate/scripts/rule-project.cjs) | - |
| `scripts` | [rule-source.cjs](skills/05-rule-generate/scripts/rule-source.cjs) | - |
| `scripts` | [scoped-rules-loader.cjs](skills/05-rule-generate/scripts/scoped-rules-loader.cjs) | - |
| `scripts` | [validate-rule.cjs](skills/05-rule-generate/scripts/validate-rule.cjs) | - |
| `scripts` | [write-rule.cjs](skills/05-rule-generate/scripts/write-rule.cjs) | - |
| `-` | [SKILL.md](skills/05-rule-generate/SKILL.md) | `Creates, updates, publishes or removes a coding rule across hosts when a convention is set, changed or dropped, not for skills, agents or hooks.` |

#### `skills/06-agent-generate`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-frame.md](skills/06-agent-generate/actions/01-frame.md) | - |
| `actions` | [02-plan.md](skills/06-agent-generate/actions/02-plan.md) | - |
| `actions` | [03-write.md](skills/06-agent-generate/actions/03-write.md) | - |
| `assets` | [agent-plan.md](skills/06-agent-generate/assets/agent-plan.md) | - |
| `assets` | [agent-report.md](skills/06-agent-generate/assets/agent-report.md) | - |
| `assets` | [agent-template.md](skills/06-agent-generate/assets/agent-template.md) | `{{what it does}}. Use to {{when to call it}}.` |
| `references` | [agent-authoring.md](skills/06-agent-generate/references/agent-authoring.md) | - |
| `references` | [hosts.md](skills/06-agent-generate/references/hosts.md) | - |
| `references` | [writer.md](skills/06-agent-generate/references/writer.md) | - |
| `scripts` | [contract.json](skills/06-agent-generate/scripts/contract.json) | - |
| `scripts` | [validate-agent.cjs](skills/06-agent-generate/scripts/validate-agent.cjs) | - |
| `scripts` | [write-agent.cjs](skills/06-agent-generate/scripts/write-agent.cjs) | - |
| `-` | [SKILL.md](skills/06-agent-generate/SKILL.md) | `Creates or updates an agent, a focused role, across the host AI tools, when the user wants a new agent or to refactor one.` |

#### `skills/07-command-generate`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-frame.md](skills/07-command-generate/actions/01-frame.md) | - |
| `actions` | [02-plan.md](skills/07-command-generate/actions/02-plan.md) | - |
| `actions` | [03-write.md](skills/07-command-generate/actions/03-write.md) | - |
| `assets` | [command-plan.md](skills/07-command-generate/assets/command-plan.md) | - |
| `assets` | [command-report.md](skills/07-command-generate/assets/command-report.md) | - |
| `assets` | [command-template.md](skills/07-command-generate/assets/command-template.md) | `{{what the command does, one line}}` |
| `references` | [command-authoring.md](skills/07-command-generate/references/command-authoring.md) | - |
| `references` | [hosts.md](skills/07-command-generate/references/hosts.md) | - |
| `references` | [writer.md](skills/07-command-generate/references/writer.md) | - |
| `scripts` | [contract.json](skills/07-command-generate/scripts/contract.json) | - |
| `scripts` | [validate-command.cjs](skills/07-command-generate/scripts/validate-command.cjs) | - |
| `scripts` | [write-command.cjs](skills/07-command-generate/scripts/write-command.cjs) | - |
| `-` | [SKILL.md](skills/07-command-generate/SKILL.md) | `Creates or updates a slash command, a one-shot prompt typed as /name, across the host AI tools, when the user wants a new command or to refactor one.` |

#### `skills/08-hook-generate`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-frame.md](skills/08-hook-generate/actions/01-frame.md) | - |
| `actions` | [02-plan.md](skills/08-hook-generate/actions/02-plan.md) | - |
| `actions` | [03-write.md](skills/08-hook-generate/actions/03-write.md) | - |
| `actions` | [04-verify.md](skills/08-hook-generate/actions/04-verify.md) | - |
| `assets` | [hook-plan.md](skills/08-hook-generate/assets/hook-plan.md) | - |
| `assets` | [hook-report.md](skills/08-hook-generate/assets/hook-report.md) | - |
| `references` | [hook-authoring.md](skills/08-hook-generate/references/hook-authoring.md) | - |
| `references` | [hosts.md](skills/08-hook-generate/references/hosts.md) | - |
| `references` | [writer.md](skills/08-hook-generate/references/writer.md) | - |
| `scripts` | [config-formats.cjs](skills/08-hook-generate/scripts/config-formats.cjs) | - |
| `scripts` | [hook-hosts.cjs](skills/08-hook-generate/scripts/hook-hosts.cjs) | - |
| `scripts` | [write-hook.cjs](skills/08-hook-generate/scripts/write-hook.cjs) | - |
| `-` | [SKILL.md](skills/08-hook-generate/SKILL.md) | `Creates, updates or removes a project hook in each host AI tool's native format, when the user wants an action to run at a lifecycle moment.` |

#### `skills/09-mermaid`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-mermaid.md](skills/09-mermaid/actions/01-mermaid.md) | - |
| `references` | [mermaid-conventions.md](skills/09-mermaid/references/mermaid-conventions.md) | - |
| `-` | [SKILL.md](skills/09-mermaid/SKILL.md) | `Generate a valid Mermaid diagram from a written source through a plan, generate, review loop. Use when the user wants to turn an architecture, lifecycle, or flow into a Mermaid diagram. Not for other diagram formats or image rendering.` |

#### `skills/10-learn`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-find.md](skills/10-learn/actions/01-find.md) | - |
| `actions` | [02-propose.md](skills/10-learn/actions/02-propose.md) | - |
| `actions` | [03-write.md](skills/10-learn/actions/03-write.md) | - |
| `assets` | [adr-template.md](skills/10-learn/assets/adr-template.md) | - |
| `assets` | [learn-record.md](skills/10-learn/assets/learn-record.md) | - |
| `assets` | [proposal-table.md](skills/10-learn/assets/proposal-table.md) | - |
| `assets` | [report.md](skills/10-learn/assets/report.md) | - |
| `references` | [destinations.md](skills/10-learn/references/destinations.md) | - |
| `references` | [signals.md](skills/10-learn/references/signals.md) | - |
| `references` | [writer.md](skills/10-learn/references/writer.md) | - |
| `scripts` | [write-decision.cjs](skills/10-learn/scripts/write-decision.cjs) | - |
| `-` | [SKILL.md](skills/10-learn/SKILL.md) | `Captures durable project learnings as memory, decisions or generated rules, when the user wants to remember, record or formalize one.` |

#### `skills/11-explore`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-survey.md](skills/11-explore/actions/01-survey.md) | - |
| `actions` | [02-drill.md](skills/11-explore/actions/02-drill.md) | - |
| `references` | [ai-mapping.md](skills/11-explore/references/ai-mapping.md) | - |
| `-` | [SKILL.md](skills/11-explore/SKILL.md) | `Explore the current project across its tooling, context, and codebase. Use to survey what is installed, see what is available, or find which skill, agent, or rule fits a goal. Not for choosing the next step or running an item; it only points.` |

#### `skills/12-cook`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-list.md](skills/12-cook/actions/01-list.md) | - |
| `actions` | [02-upsert.md](skills/12-cook/actions/02-upsert.md) | - |
| `actions` | [03-research.md](skills/12-cook/actions/03-research.md) | - |
| `actions` | [04-apply.md](skills/12-cook/actions/04-apply.md) | - |
| `actions` | [05-validate.md](skills/12-cook/actions/05-validate.md) | - |
| `assets` | [recipe-template.md](skills/12-cook/assets/recipe-template.md) | - |
| `assets` | [research-checklist.md](skills/12-cook/assets/research-checklist.md) | - |
| `assets` | [research-goal-checklist.md](skills/12-cook/assets/research-goal-checklist.md) | - |
| `assets` | [validation-report-template.md](skills/12-cook/assets/validation-report-template.md) | - |
| `references` | [recipe-contract.md](skills/12-cook/references/recipe-contract.md) | - |
| `references` | [recipe-locations.md](skills/12-cook/references/recipe-locations.md) | - |
| `references` | [research-playbook.md](skills/12-cook/references/research-playbook.md) | - |
| `-` | [SKILL.md](skills/12-cook/SKILL.md) | `Manages project recipes and practical guides. Use when the user wants to find a recipe, document a technique, research improvements, follow an existing guide, or check that its steps are usable.` |

#### `skills/13-access-check`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-check.md](skills/13-access-check/actions/01-check.md) | - |
| `assets` | [access-report.md](skills/13-access-check/assets/access-report.md) | - |
| `-` | [SKILL.md](skills/13-access-check/SKILL.md) | `Checks read-only each link of the project's ecosystem against this machine's access, when the user wants to verify or diagnose service access.` |

#### `skills/14-schedule-generate`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-configure.md](skills/14-schedule-generate/actions/01-configure.md) | - |
| `actions` | [02-test.md](skills/14-schedule-generate/actions/02-test.md) | - |
| `assets` | [task-prompt.md](skills/14-schedule-generate/assets/task-prompt.md) | - |
| `-` | [SKILL.md](skills/14-schedule-generate/SKILL.md) | `Configures a scheduled agent task and proves it on one real run, when the user wants to schedule agent work or test an existing scheduled task.` |

#### `skills/15-flow-generate`

| Group | File | Description |
|-------|------|---|
| `actions` | [01-define.md](skills/15-flow-generate/actions/01-define.md) | - |
| `actions` | [02-write.md](skills/15-flow-generate/actions/02-write.md) | - |
| `actions` | [03-verify.md](skills/15-flow-generate/actions/03-verify.md) | - |
| `assets` | [brief.md](skills/15-flow-generate/assets/brief.md) | - |
| `assets` | [contract-template.md](skills/15-flow-generate/assets/contract-template.md) | - |
| `assets` | [flow-plan.md](skills/15-flow-generate/assets/flow-plan.md) | - |
| `assets` | [flow-template.md](skills/15-flow-generate/assets/flow-template.md) | `{{description}}` |
| `assets` | [phase-template.md](skills/15-flow-generate/assets/phase-template.md) | - |
| `references` | [flow-authoring.md](skills/15-flow-generate/references/flow-authoring.md) | - |
| `references` | [mermaid-format.md](skills/15-flow-generate/references/mermaid-format.md) | - |
| `scripts` | [contract.json](skills/15-flow-generate/scripts/contract.json) | - |
| `scripts` | [flow-state.cjs](skills/15-flow-generate/scripts/flow-state.cjs) | - |
| `scripts` | [messages.json](skills/15-flow-generate/scripts/messages.json) | - |
| `scripts` | [scaffold-flow.cjs](skills/15-flow-generate/scripts/scaffold-flow.cjs) | - |
| `scripts` | [scaffold-messages.json](skills/15-flow-generate/scripts/scaffold-messages.json) | - |
| `scripts` | [validate-flow.cjs](skills/15-flow-generate/scripts/validate-flow.cjs) | - |
| `-` | [SKILL.md](skills/15-flow-generate/SKILL.md) | `Creates or revises a flow, a skill chaining skills and agents through phases and user pauses, its runtime refusing a skipped step; not for one skill.` |

