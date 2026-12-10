# Compatibility

What each AI tool receives from the framework.

<!--support:start-->

| Tool | Directory | Marketplace | Hosted catalog | Flat files | Skills | Agents | MCP | Hooks | Rules | Commands | Install verified on |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Claude Code | `.claude/` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 2.1.333 |
| Cursor | `.cursor/` | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | unverified |
| GitHub Copilot | `.github/` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 1.0.114 |
| OpenCode | `.opencode/` | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | Some events | ✅ | ✅ | unverified |
| Kilo Code | `.kilo/` | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | Some events | ✅ | ✅ | unverified |
| Codex | `.codex/` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 0.172.0 |
| Antigravity CLI | `.agents/` | Plugin directory `.agents/plugins/` | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | unverified |
| Kiro | `.kiro/` | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | unverified |
| Kimi Code CLI | `.kimi-code/` | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ | Marketplace only | ✅ | ✅ | unverified |

<!--support:end-->

| Cell | Meaning |
| --- | --- |
| ✅ | Supported |
| ❌ | Not supported |
| Some events | Through a generated bridge; events in [Hook events](#hook-events) |
| Install verified on | The host version the fixture was recorded on (`recorded-host-behavior.contract.ts`). A weekly job installs the host's latest release and checks that its plugin add, install, list and remove still answer as recorded. It does not execute what a surface does once loaded; `make check-hosts` is the manual check. `unverified`: no weekly job for that host |

## Hook events

What the CLI delivers for a plugin's hooks per host. The event map is in `cli/src/composition/tool-profiles/`, the refusal in each adapter under `cli/assets/hooks-runtime/`.

| Host | SessionStart | UserPromptSubmit | PreToolUse | PostToolUse | Stop | SessionEnd | SubagentStop | Refuse a write | Person message |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Claude Code | yes | yes | yes | yes | yes | yes | yes | yes | yes, `systemMessage` ([hooks](https://code.claude.com/docs/en/hooks)) |
| Codex | yes | yes | yes | yes | yes | yes | yes | yes | yes, `systemMessage` as a warning ([hooks](https://developers.openai.com/codex/hooks)) |
| GitHub Copilot | yes | yes | yes | yes | yes | yes | yes | yes | yes, a `progress` line, text mode only and hidden under `--silent` ([hooks](https://docs.github.com/en/copilot/reference/hooks-configuration)) |
| Cursor | yes | yes | yes | yes | yes | no | yes | no | no: `user_message` only on a denial ([hooks](https://cursor.com/docs/hooks)) |
| OpenCode | yes | yes | yes | yes | yes | no | no | yes | yes, a TUI toast from the server plugin, not the V2 plugin or `opencode run` (probed) |
| Kilo Code | yes | yes | yes | yes | yes | no | no | yes | no: its TUI subscribes to the toast event, not observed (source) |
| Antigravity CLI | yes | no | yes | yes | yes | no | no | yes | no: `injectSteps` has an `errorMessage`, not used (binary strings) |
| Kiro | yes | yes | yes | yes | yes | no | yes | yes | no: stderr is a user warning on `AgentSpawn` only ([hooks](https://kiro.dev/docs/hooks/types/)) |
| Kimi Code CLI | yes | yes | no | no | no | no | no | no | no: the adapter prints no person message; a hook failure is the only warning ([hooks](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/hooks.html)) |

yes: the CLI writes the event to the host's hook file or bridge. no: it drops the event, and a build warns where it can.

Sources: [Claude Code](https://code.claude.com/docs/en/hooks), [Codex](https://developers.openai.com/codex/hooks), [Copilot](https://docs.github.com/en/copilot/reference/hooks-configuration), [Cursor](https://cursor.com/docs/hooks), [Antigravity](https://antigravity.google/docs/hooks), [Kiro](https://kiro.dev/docs/hooks/), [OpenCode](https://opencode.ai/docs/plugins/), [Kilo](https://kilo.ai/docs/automate/extending/plugins), [Kimi](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/hooks.html).

## Limits

### Antigravity CLI

A command ships as a skill, `agy` loading no command file: a flat build writes `.agents/skills/<plugin>-<command>/SKILL.md` and a plugin build `skills/<plugin>-<command>/SKILL.md`, invoked as `/<plugin>-<command>` ([skills](https://antigravity.google/docs/skills)). Its `argument-hint` is dropped.

| Limit | What it means for you |
| --- | --- |
| A hook matcher takes only the tools Write, Edit and Bash, renamed to `agy`'s own | Any other tool name is dropped from the matcher |
| A level 1 `PostToolUse` answer is not relayed to the model | Use level 2 to feed the model after a tool |
| A level 2 `PostToolUse` answer reaches the model at its next call; probed on `gemini-4-hydrogen-low` and `-medium` only, and on the plugin route with a probe plugin | `aidd-context` alone releases it, one release spawn per model call; a plugin installed without `aidd-context`, or any source other than the framework marketplace, holds answers nothing releases; how `agy` combines several `PreInvocation` answers is unverified |
| A silent `PreToolUse` script answers `allow` | Print a refusal to block; silence never does |
| A subagent's `tools` list keeps only tools with a name on the host | A Claude tool with no host name is dropped from its agent |
| <!--limit:antigravity:catalog--> The docs describe no third-party marketplace and no ref or tag pinning, and a plugin repository carries its `plugin.json` at its root, so a multi-plugin catalog branch is not installable ([marketplace](https://antigravity.google/docs/marketplace/), [build plugins](https://antigravity.google/docs/build-plugins/)) | Install from the release ZIP into `.agents/plugins/` |

### Kimi Code CLI

A flat build ships a command as a skill, `.agents/skills/<plugin>-<command>/SKILL.md`, invoked as `/skill:<plugin>-<command>` ([skills](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/skills.html)); the marketplace plugin carries it as a command. Its `argument-hint` is dropped.

| Limit | What it means for you |
| --- | --- |
| Only `SessionStart` and `UserPromptSubmit` are delivered | `PreToolUse`, `PostToolUse` and `Stop` hooks do not run |
| Whether `SessionStart` output reaches the model is unverified | The CLI prints none, so a `SessionStart` script's context may not arrive |
| `UserPromptSubmit` carries `prompt` as a list of text parts | A script reading it as a string breaks |
| A subagent's `tools` list keeps only tools with a name on the host | A Claude tool with no host name is dropped from its agent |
| <!--limit:kimi:hooks--> Hooks live only in the user `config.toml` and in a local plugin, with no project-level hook file ([hooks](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/hooks.html)) | A flat build ships no hooks; the marketplace plugin carries them |
| <!--limit:kimi:catalog--> Kimi takes a catalog as a JSON file or URL through `/plugins marketplace <source>`, with no command-line verb to register one and no Git catalog ([plugins](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/plugins.html)); aidd publishes no such JSON | Install from the release ZIP, or `aidd setup --global --ide kimi` |

### Cursor

| Limit | What it means for you |
| --- | --- |
| Only a project `.cursor/hooks.json` fires | A plugin-scope hooks file does nothing |
| `postToolUse` takes `additional_context` only, so `decision: block` is dropped ([hooks](https://cursor.com/docs/hooks)) | A `PostToolUse` block does not stop Cursor |
| A headless `cursor-agent -p` run that ends in error fires `sessionEnd`, not `stop`, and `sessionEnd` takes no output | A `Stop` hook such as a memory sync runs on that `sessionEnd`, but cannot continue the turn |
| <!--limit:cursor:catalog--> `cursor-agent` requires a sign-in and has no command to install a plugin, which Cursor installs from its UI ([plugins](https://cursor.com/docs/plugins)) | Install from the release ZIP, see [Install](INSTALL.md#cursor) |

### OpenCode and Kilo Code

| Limit | What it means for you |
| --- | --- |
| A subagent's child session runs neither `SessionStart` nor `Stop` | Hooks fire once per task, not per subagent |
| One `Stop` hook per plugin can continue a turn | After one blocks, the next stay silent |
| A `Stop` script runs inside the host's event hook | The whole host process waits for it, up to 5 s on every idle |
| A `SessionStart` script that exits 2 has its stderr added to the model's system prompt | Claude Code shows it to the person only; do not exit 2 for a message |
| On OpenCode 2, a refusal reaches only write and edit, and a message for the person is not shown | A hook that refuses a shell command is not stopped there |
| On OpenCode 2, a required finding is appended to the tool's result but never queued | A required `PostToolUse` finding is only informing there |
| A `UserPromptSubmit` throw stops the prompt but its reason reaches neither the person nor the model | A `UserPromptSubmit` script cannot refuse with a reason |
| A child session's prompt, the one its parent wrote, reaches `UserPromptSubmit` too | A `UserPromptSubmit` hook also runs for a subagent's task |
| A call made through Code Mode was not observed reaching a hook | Do not rely on a hook for those calls |
| On Kilo, a script's message for the person is not shown | Kilo has no person channel |
| In `kilo run`, a follow-up sent from `dispose` fails: the run drains and exits before it | A `Stop` follow-up sent at exit does not continue a headless Kilo run |
| <!--limit:opencode:marketplace--> `opencode plugin <module>` installs only an npm module, a code package with a `package.json`, which an aidd markdown plugin is not (`opencode plugin --help`) | Use flat files |
| <!--limit:kilo:marketplace--> `kilo plugin <module>` installs only an npm module, as OpenCode does (`kilo plugin --help`) | Use flat files |

### Codex

A command ships as a skill, Codex having deprecated custom prompts for skills: a flat build writes `.agents/skills/<plugin>-<command>/SKILL.md` and a plugin build `skills/<plugin>-<command>/SKILL.md`, invoked `$<plugin>-<command>` ([skills](https://learn.chatgpt.com/docs/build-skills)). Its `argument-hint` is dropped.

| Limit | What it means for you |
| --- | --- |
| A hook is skipped silently until a person trusts it | Approve it once in an interactive session, or pass `--dangerously-bypass-hook-trust` to `codex exec` |
| A plugin installed from a marketplace registers no agent | Agents load from `~/.codex/agents` (`aidd setup --global`) or the project's `.codex/agents` (flat build) |

### Kiro

| Limit | What it means for you |
| --- | --- |
| A tool matcher becomes Kiro's tool tags, one hook per tag | Only `PostToolUse` takes a matcher; `Write`, `Edit` and `Delete` map to `write`, the shell tools to `shell` |
| Text a `PostToolUse` hook prints was not seen reaching the model | Do not use `PostToolUse` to feed the model on Kiro |
| <!--limit:kiro:marketplace--> `kiro-cli powers install` takes a power by name or local path, and no marketplace is documented ([CLI](https://kiro.dev/docs/cli/)); aidd builds no Power | Use flat files |
