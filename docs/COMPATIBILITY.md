# Compatibility

What each AI tool receives from the framework.

<!--support:start-->

| Tool | Directory | Marketplace | Hosted catalog | Flat files | Skills | Agents | MCP | Hooks | Rules | Commands |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Claude Code | `.claude/` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ |
| Cursor | `.cursor/` | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ |
| GitHub Copilot | `.github/` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | Marketplace only |
| OpenCode | `.opencode/` | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | Some events | ✅ | ✅ |
| Kilo Code | `.kilo/` | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | Some events | ✅ | ✅ |
| Codex | `.codex/` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| Antigravity CLI | `.agents/` | Plugin directory `.agents/plugins/` | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | Flat files only | ❌ |
| Kiro | `.kiro/` | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Kimi Code CLI | `.kimi-code/` | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ | Marketplace only | Flat files only | Marketplace only |

<!--support:end-->

| Cell | Meaning |
| --- | --- |
| ✅ | Supported |
| ❌ | Not delivered, see [Limits](#limits) |
| Some events | Through a generated bridge; events in [Hook events](#hook-events) |

## Memory and scope

<!--scope:start-->

| Tool | Memory files | Every project |
| --- | --- | --- |
| Claude Code | `CLAUDE.md` | ✅ |
| Cursor | `AGENTS.md` | No hooks |
| GitHub Copilot | `.github/copilot-instructions.md`, `AGENTS.md` | ✅ |
| OpenCode | `AGENTS.md`, `opencode.json` | Skills and agents only |
| Kilo Code | `.kilo/kilo.jsonc`, `AGENTS.md` | Skills and agents only |
| Codex | `AGENTS.md` | ✅ |
| Antigravity CLI | `AGENTS.md` | ❌ |
| Kiro | `AGENTS.md` | ❌ |
| Kimi Code CLI | `AGENTS.md` | ✅ |

<!--scope:end-->

| Column | Meaning |
| --- | --- |
| Memory files | What the `aidd-context:02-project-memory` skill writes |
| Every project | What `aidd setup --global` installs once for the whole machine |

## Hook events

What the CLI delivers for a plugin's hooks per host. The event map is in `cli/src/composition/tool-profiles/`, the refusal in each adapter under `cli/assets/hooks-runtime/`.

| Host | SessionStart | UserPromptSubmit | PreToolUse | PostToolUse | Stop | SessionEnd | SubagentStop | Refuse a write | Person message |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Claude Code | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Codex | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| GitHub Copilot | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Cursor | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| OpenCode | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Kilo Code | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ |
| Antigravity CLI | ✅ | ❌ | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ |
| Kiro | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ |
| Kimi Code CLI | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

✅: the CLI writes the event to the host's hook file or bridge. ❌: it drops the event, and a build warns where it can.

Sources: [Claude Code](https://code.claude.com/docs/en/hooks), [Codex](https://developers.openai.com/codex/hooks), [Copilot](https://docs.github.com/en/copilot/reference/hooks-configuration), [Cursor](https://cursor.com/docs/hooks), [Antigravity](https://antigravity.google/docs/hooks), [Kiro](https://kiro.dev/docs/hooks/), [OpenCode](https://opencode.ai/docs/plugins/), [Kilo](https://kilo.ai/docs/automate/extending/plugins), [Kimi](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/hooks.html).

## Limits

Each row: the surface, the limit, what it means for you, and its source (a host doc, `probed` when observed on the real host, `unverified`, or `—`).

### Claude Code

| Surface | Limit | What it means for you | Source |
| --- | --- | --- | --- |
| Rules | A plugin loads no `rules/` | Use `.claude/rules/` or a skill | probed |
| Rules | Flat files: AIDD does not build them yet | Use `.claude/rules/` | [memory](https://code.claude.com/docs/en/memory) |

### Cursor

| Surface | Limit | What it means for you | Source |
| --- | --- | --- | --- |
| Every project | No hooks: only a project hooks file fires | Run `aidd setup --ide cursor` in the project | — |
| Rules | AIDD does not build them yet | Use `.cursor/rules/` | [plugins](https://cursor.com/docs/plugins) |
| Install | A catalog needs a manual review; no command registers one | Install from the release ZIP, see [Install](INSTALL.md#cursor) | [plugins](https://cursor.com/docs/plugins) |
| Hooks | Only a project `.cursor/hooks.json` fires | A plugin-scope hooks file does nothing | — |
| Hooks | `postToolUse` takes `additional_context` only | A `PostToolUse` block does not stop Cursor | [hooks](https://cursor.com/docs/hooks) |
| Hooks | A headless run ending in error fires `sessionEnd`, not `stop` | A `Stop` hook runs there but cannot continue the turn | — |
| Hooks | No person message, except `user_message` on a denial | — | [hooks](https://cursor.com/docs/hooks) |

### GitHub Copilot

| Surface | Limit | What it means for you | Source |
| --- | --- | --- | --- |
| Rules | AIDD does not build them yet | Use `.github/instructions/` | [instructions](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-custom-instructions) |
| Commands | Flat files: AIDD does not build them yet | Use the marketplace or a skill | — |
| Hooks | A person message is a `progress` line, text mode only | `--silent` hides it | [hooks](https://docs.github.com/en/copilot/reference/hooks-configuration) |

### OpenCode and Kilo Code

| Surface | Limit | What it means for you | Source |
| --- | --- | --- | --- |
| Every project | AIDD copies skills and agents only | Run `aidd setup` in the project for the rest | — |
| Install | `opencode plugin` and `kilo plugin` install only npm modules | Use flat files | probed |
| Hooks | A subagent's child session runs neither `SessionStart` nor `Stop` | Its end runs `SubagentStop`, and its tool calls name it in `agent_id`; one sent to the background is checked at the next `Stop` only | probed |
| Hooks | OpenCode 2: a `task` call was not seen naming its subagent | `SubagentStop` does not run there | unverified |
| Hooks | Only one `Stop` hook per plugin can continue a turn | After one blocks, the next stay silent | — |
| Hooks | The first bridge reached for a tool call starts every bridge's `PostToolUse` scripts together | A `PostToolUse` script cannot rely on another's side effect; each answer still comes in list order | — |
| Hooks | A `Stop` script runs inside the host's event hook | The host waits for it, up to 5 s on every idle | — |
| Hooks | A `SessionStart` exit 2 adds its stderr to the system prompt | Do not exit 2 for a message | — |
| Hooks | A `UserPromptSubmit` throw's reason reaches neither person nor model | A script cannot refuse a prompt with a reason | — |
| Hooks | A subagent's task also reaches `UserPromptSubmit` | The hook runs for subagents too | — |
| Hooks | A Code Mode call was not seen reaching a hook | Do not rely on a hook for those calls | probed |
| Hooks | OpenCode 2: a refusal reaches only write and edit | A refused shell command still runs | — |
| Hooks | OpenCode: the person message is a server-plugin TUI toast | None on OpenCode 2, the V2 plugin or `opencode run` | probed |
| Hooks | OpenCode 1: a `Stop` follow-up waits for the host to shut down, or 500 ms | A prompt sent within that wait has `Stop` judge a turn under way | probed |
| Hooks | Kilo: no person channel | A script's message for the person is not shown | — |
| Hooks | `kilo run`: a follow-up sent from `dispose` fails | A `Stop` follow-up does not continue a headless run | — |

### Codex

| Surface | Limit | What it means for you | Source |
| --- | --- | --- | --- |
| Rules | No plugin `rules/` documented | Use flat files, listed in `AGENTS.md` | [plugins](https://developers.openai.com/codex/plugins/build) |
| Agents | A plugin installed from a marketplace registers no agent | Use `aidd setup --global` or a flat build | — |
| Hooks | A hook is skipped until a person trusts it | Approve once, or `codex exec --dangerously-bypass-hook-trust` | — |
| Hooks | A person message shows as a warning | — | [hooks](https://developers.openai.com/codex/hooks) |
| Commands | Custom prompts are deprecated for skills; a plugin bundles none | Write the command as a skill | [custom prompts](https://learn.chatgpt.com/docs/custom-prompts), [plugins](https://developers.openai.com/codex/plugins/build) |

### Antigravity CLI

| Surface | Limit | What it means for you | Source |
| --- | --- | --- | --- |
| Every project | AIDD does not install it yet | Run `aidd setup` in the project | — |
| Rules | Plugin directory: AIDD does not build them yet | Use flat files | [plugins](https://antigravity.google/docs/plugins) |
| Install | No third-party marketplace or ref pinning; `plugin.json` sits at the repository root | Install from the release ZIP into `.agents/plugins/` | [marketplace](https://antigravity.google/docs/marketplace/), [build plugins](https://antigravity.google/docs/build-plugins/) |
| Agents | A subagent's `tools` keeps only tools named on the host | A Claude tool with no host name is dropped | — |
| Hooks | A matcher takes only Write, Edit and Bash | Other tool names are dropped | — |
| Hooks | A `PostToolUse` answer is not relayed to the model | A finding reaches the model at the turn end only | — |
| Hooks | A silent `PreToolUse` script answers `allow` | Print a refusal to block | — |
| Hooks | No person message; `injectSteps` has an unused `errorMessage` | — | probed |
| Commands | A plugin loads no `commands/`; workflows are deprecated | Write the command as a skill, `/<skill-name>` | [plugins](https://antigravity.google/docs/plugins) |

### Kiro

| Surface | Limit | What it means for you | Source |
| --- | --- | --- | --- |
| Every project | AIDD does not install it yet | Run `aidd setup` in the project | — |
| Hooks | A subagent's `PostToolUse` does not name it, only its `SubagentStop` does | A subagent's files are checked at `Stop`, not at its own end | probed |
| Install | A power installs from the curated marketplace or a GitHub URL only | Use flat files | [powers](https://kiro.dev/docs/powers/) |
| Hooks | A matcher becomes tool tags, one hook per tag, `PostToolUse` only | `Write`, `Edit`, `Delete` map to `write`; shell tools to `shell` | — |
| Hooks | `PostToolUse` output was not seen reaching the model | Do not use it to feed the model | probed |
| Hooks | The person message is a stderr warning on `AgentSpawn` only | — | [hooks](https://kiro.dev/docs/hooks/types/) |

### Kimi Code CLI

| Surface | Limit | What it means for you | Source |
| --- | --- | --- | --- |
| Rules | No plugin `rules/` documented | Use flat files, listed in `AGENTS.md` | [plugins](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/plugins.html) |
| Install | A catalog is a JSON file or URL, added in the TUI only | Install from the release ZIP, or `aidd setup --global --ide kimi` | [plugins](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/plugins.html) |
| Agents | A subagent's `tools` keeps only tools named on the host | A Claude tool with no host name is dropped | — |
| Hooks | Only `SessionStart` and `UserPromptSubmit` run | `PreToolUse`, `PostToolUse` and `Stop` hooks do not | — |
| Hooks | `SessionStart` output may not reach the model | — | unverified |
| Hooks | `UserPromptSubmit` carries `prompt` as a list of text parts | A script reading a string breaks | — |
| Hooks | No person message; a hook failure is the only warning | — | [hooks](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/hooks.html) |
