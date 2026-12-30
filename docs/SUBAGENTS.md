# 🤝 Subagents

Four generic agents your AI tool can hand work to, each in a fresh context. They ship with the `aidd-orchestrator` plugin; the skill that calls one gives it its concern, so the same executor writes code under `aidd-dev` and a spec under `aidd-pm`.

## 📑 Contents

- [How it works](#-how-it-works)
- [Which agent for which task](#-which-agent-for-which-task)
- [Install](#-install)
- [Models](#-models)
- [Limits](#-limits)

## 🔀 How it works

Your main session keeps the conversation and decides what to delegate. Each agent gets a scoped brief, works in its own context, and returns its result to the main session, which owns the final answer.

```mermaid
sequenceDiagram
  actor You
  participant Main as Main session
  participant Explorer
  participant Executor
  participant Validator
  participant Reviewer
  You->>Main: Request
  Main->>Explorer: Where is it? How does it work?
  Explorer-->>Main: Answer with sources
  Main->>Executor: Build or fix this, with criteria
  Executor-->>Main: Changes and checks
  Main->>Validator: Does it meet the criteria?
  Validator-->>Main: Validated yes or no
  Main->>Reviewer: Is it clean and coherent?
  Reviewer-->>Main: Findings
  Main-->>You: Result
```

Each step is optional: the main session calls only the agents the task needs, and repeats execution when validation or review finds a gap.

Only `/aidd-orchestrator:01-sdlc` names an agent, by its role (`validator`), so a run delegates the same way every time; other workflows ask for a responsibility. The host resolves the role to its install, `aidd-orchestrator:validator` from the Claude Code marketplace or `aidd-orchestrator-validator` in a project distribution, or gives the brief to its default subagent when the agent is not installed.

## 🧭 Which agent for which task

| Agent | Tier | Use it to | It returns | Writes files, by instruction |
| --- | --- | --- | --- | --- |
| [Explorer](../plugins/aidd-orchestrator/agents/explorer.md) | light | Find files and symbols, trace a flow, answer a codebase question before a change | The answer, with sources and unknowns | No |
| [Executor](../plugins/aidd-orchestrator/agents/executor.md) | light | Write or fix code and docs within a defined scope, then verify them | `COMPLETE`, `INCOMPLETE` or `BLOCKED`, with changes and checks run | Yes |
| [Validator](../plugins/aidd-orchestrator/agents/validator.md) | light | Confirm delivered work meets the request and its acceptance criteria | `Validated: yes` or `no`, with what failed | No; runs checks |
| [Reviewer](../plugins/aidd-orchestrator/agents/reviewer.md) | smart | Find defects, contradictions, duplication and needless complexity in finished work | `no actionable findings`, `changes needed` or `insufficient evidence`, with findings | No; only the review report a workflow asks for |

## 📦 Install

In Claude Code, [add the AIDD marketplace](INSTALL.md#marketplace) and run `/plugin install aidd-orchestrator@aidd-framework`. For other tools, see the [quick start](../README.md#quick-start). Open a new session to load the agents. See [Limits](#-limits) for Codex plugin support.

For every project on the machine at once:

```bash
aidd setup --global --ide claude,codex,copilot,cursor,kilo,opencode --plugins all
aidd sync --global   # re-applies the release installed; a newer one needs `aidd setup --global` again
```

## 🧠 Models

By default, everything runs on the model picked in your tool. A provider gives each tier its own model.

### Tiers

| Tier | Runs |
| --- | --- |
| smart | Reviewer |
| standard | Main session, on Claude Code and OpenCode only |
| light | Explorer, executor, validator |

### Providers

| Provider | Tools | Needs | smart | standard | light |
| --- | --- | --- | --- | --- | --- |
| `openai` | Codex, Copilot, OpenCode, Kilo | | `gpt-6.1-sol` | `gpt-6.1-terra` | `gpt-6-luna` |
| `anthropic` | Claude Code, Copilot, Cursor, OpenCode, Kilo | API key on OpenCode | `claude-opus-5-5` | `claude-sonnet-5-5` | `claude-haiku-5-5` |
| `claude-agent` | OpenCode 2 | Claude subscription, `opencode auth login claude-agent` | `opus` | `sonnet` | `haiku` |
| `mistral` | OpenCode, Kilo | | `mistral-large-4` | `mistral-large-4` | `mistral-small-latest` |

### Choose a provider

```bash
aidd setup --ide <tool> --provider <provider>
aidd setup --ide <tool> --provider none      # back to your tool's model
```

- One provider per run: every `--ide` must support it.
- The provider is saved for the whole machine; other projects follow at their next install.

### Options

| Option | Effect |
| --- | --- |
| `--model light=<id>,smart=<id>` | another model for a tier |
| `--agents-only` | leaves the main session alone |
| `--global` | installs for every project |

## 🚧 Limits

- **Tools:** every agent inherits the calling session's tools and permissions; what it writes is an instruction, not a restriction.
- **Codex:** a Codex plugin cannot carry agents, so only the flat distribution installs them, in `.codex/agents/`, and Codex loads them only in a trusted project; `aidd setup --global` puts them in `~/.codex/agents/` instead.
- **Models:** OpenCode V1 reads the same file but not the `#<effort>` variant. Only `aidd setup` or `aidd translate --provider` pins them, not `/plugin install`. `aidd clean` cleans one project and keeps the machine-wide provider; `aidd clean --global --force` forgets it and restores the main session's model.
- **Updates:** reinstalling replaces the agents still shipped; one removed from the plugin stays where a copy put it until you delete it.

Sources: [Claude Code sub-agents](https://code.claude.com/docs/en/sub-agents), [Copilot custom agents](https://docs.github.com/en/copilot/reference/custom-agents-configuration), [OpenCode agents](https://opencode.ai/v2/docs/agents), [Codex subagents](https://developers.openai.com/codex/subagents), [Cursor subagents](https://cursor.com/docs/subagents).
