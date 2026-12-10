// Characterization corpus for write-hook.cjs: every option, refusal, host format and file state it handles.
const SCRIPT = "#!/usr/bin/env node\nprocess.exit(0);\n";
const PLUGIN = "export default { id: \"guard-shell\", server: async () => ({}) };\n";
const command = (target) => ({ runner: "node", extension: "cjs", script: SCRIPT, timeout: 30, ...target });
const hook = {
  name: "guard-shell",
  hosts: {
    claude: command({ event: "PreToolUse", matcher: "Bash" }),
    codex: command({ event: "PreToolUse", matcher: "Bash" }),
    cursor: command({ event: "preToolUse" }),
    copilot: command({ event: "preToolUse" }),
    antigravity: command({ event: "PreToolUse", matcher: "run_command" }),
    kiro: command({ event: "PreToolUse", matcher: "execute_bash" }),
  },
};
const plugins = { opencode: { plugin: PLUGIN }, kilo: { plugin: PLUGIN } };
const everyHost = { ...hook, hosts: { ...hook.hosts, ...plugins } };
const only = (...tools) => ({ ...hook, hosts: Object.fromEntries(tools.map((tool) => [tool, everyHost.hosts[tool]])) });
const withHost = (tool, target, extra = {}) => ({ ...hook, ...extra, hosts: { [tool]: target } });
const asFile = (value) => `${JSON.stringify(value, null, 2)}\n`;

const write = (input, ...extra) => ({ input, args: ["--project", "$PROJECT", "--input", "$INPUT", ...extra] });
const remove = (name, ...extra) => ({ args: ["--project", "$PROJECT", "--remove", name, ...extra] });
const args = (...list) => ({ args: list });
const refusal = (name, input) => ({ name, steps: [write(input)] });
const refuseHost = (name, tool, target, extra) => refusal(name, withHost(tool, target, extra));
const foreign = { type: "command", command: "echo mine", timeout: 5 };

const CLAUDE = ".claude/settings.json";
const CODEX = ".codex/hooks.json";
const CURSOR = ".cursor/hooks.json";
const COPILOT = ".github/hooks/guard-shell.json";
const ANTIGRAVITY = ".agents/hooks.json";
const KIRO = ".kiro/hooks/guard-shell.json";
const claudeWith = (target) => withHost("claude", command({ event: "PreToolUse", matcher: "Bash", ...target }));

module.exports = [
  // Describe
  { name: "describes every host", steps: [args("--describe")] },
  { name: "describes the named hosts in table order", steps: [args("--describe", "--hosts", "kiro,claude,kiro")] },
  { name: "describes a plugin host", steps: [args("--describe", "--hosts", "opencode,kilo")] },
  { name: "refuses to describe an unknown host", steps: [args("--describe", "--hosts", "claude,vim")] },
  { name: "describe refuses another option", steps: [args("--describe", "--plan")] },
  { name: "describe refuses a project", steps: [args("--describe", "--project", "$PROJECT")] },
  { name: "usage: hosts without describe", steps: [args("--hosts", "claude", "--project", "$PROJECT", "--input", "$INPUT")] },
  { name: "usage: empty hosts value", steps: [args("--describe", "--hosts", "")] },

  // Usage
  { name: "usage: no option", steps: [args()] },
  { name: "usage: unknown option", steps: [args("--project", "$PROJECT", "--input", "$INPUT", "--dry")] },
  { name: "usage: stray word", steps: [args("stray")] },
  { name: "usage: repeated option", steps: [args("--plan", "--plan")] },
  { name: "usage: repeated value", steps: [args("--project", "$PROJECT", "--project", "$PROJECT")] },
  { name: "usage: missing value at the end", steps: [args("--project")] },
  { name: "usage: value that is an option", steps: [args("--project", "--input")] },
  { name: "usage: no project", steps: [args("--input", "$INPUT")] },
  { name: "usage: no input or remove", steps: [args("--project", "$PROJECT")] },
  { name: "usage: input and remove together", steps: [args("--project", "$PROJECT", "--input", "$INPUT", "--remove", "guard-shell")] },

  // Project and input
  { name: "refuses a relative project", steps: [args("--project", "project", "--input", "$INPUT")] },
  { name: "refuses a missing project", steps: [args("--project", "$PROJECT/absent", "--input", "$INPUT")] },
  { name: "refuses a project that is a file", setup: { file: "x" }, steps: [{ input: hook, ...args("--project", "$PROJECT/file", "--input", "$INPUT") }] },
  { name: "refuses a project reached through a symlink", setup: { real: { dir: true }, link: { symlink: "real" } }, steps: [args("--project", "$PROJECT/link", "--input", "$INPUT")] },
  { name: "refuses an unreadable input", steps: [args("--project", "$PROJECT", "--input", "$PROJECT/absent.json")] },
  { name: "refuses input that is not JSON", steps: [write("{ not json")] },
  refusal("refuses an array request", []),
  refusal("refuses a null request", null),
  refusal("refuses a string request", '"just text"'),

  // Name and hosts
  refusal("refuses a missing name", { ...hook, name: undefined }),
  refusal("refuses a name not kebab-case", { ...hook, name: "Guard_Shell" }),
  refusal("refuses a name that is not a string", { ...hook, name: 7 }),
  refusal("refuses a missing hosts", { name: "guard-shell" }),
  refusal("refuses hosts that is an array", { name: "guard-shell", hosts: [] }),
  refusal("refuses empty hosts", { name: "guard-shell", hosts: {} }),
  refusal("refuses an unknown host", { name: "guard-shell", hosts: { vim: command({ event: "Stop" }) } }),
  refusal("refuses an inherited host name", { name: "guard-shell", hosts: { toString: command({ event: "Stop" }) } }),
  refuseHost("refuses a target that is not an object", "claude", "node"),
  refuseHost("refuses a target that is an array", "claude", []),
  refuseHost("refuses a target that is null", "claude", null),

  // Command hosts
  refuseHost("refuses a plugin field on a command host", "claude", { ...command({ event: "Stop" }), plugin: PLUGIN }),
  refuseHost("refuses an extra field on a command host", "cursor", { ...command({ event: "stop" }), shell: "bash" }),
  refuseHost("refuses an unknown event", "codex", command({ event: "Boot" })),
  refuseHost("refuses an event of another host", "cursor", command({ event: "PreToolUse" })),
  refuseHost("refuses a missing event", "kiro", command({ event: undefined })),
  refuseHost("refuses a runner with a space", "claude", command({ event: "Stop", runner: "node --inspect" })),
  refuseHost("refuses an uppercase runner", "claude", command({ event: "Stop", runner: "Node" })),
  refuseHost("refuses a runner that is a path", "claude", command({ event: "Stop", runner: "/usr/bin/node" })),
  refuseHost("refuses a runner that is not a string", "claude", command({ event: "Stop", runner: 3 })),
  refuseHost("refuses a missing runner", "claude", command({ event: "Stop", runner: undefined })),
  refuseHost("refuses the json extension", "claude", command({ event: "Stop", extension: "json" })),
  refuseHost("refuses an uppercase extension", "claude", command({ event: "Stop", extension: "CJS" })),
  refuseHost("refuses a dotted extension", "claude", command({ event: "Stop", extension: "tar.gz" })),
  refuseHost("refuses an extension that is not a string", "claude", command({ event: "Stop", extension: 1 })),
  refuseHost("refuses an empty script", "claude", command({ event: "Stop", script: " \n" })),
  refuseHost("refuses a script that is not a string", "claude", command({ event: "Stop", script: ["x"] })),
  refuseHost("refuses a missing script", "claude", command({ event: "Stop", script: undefined })),

  // Timeout
  refuseHost("refuses a zero timeout", "claude", command({ event: "Stop", timeout: 0 })),
  refuseHost("refuses a negative timeout", "claude", command({ event: "Stop", timeout: -3 })),
  refuseHost("refuses a fractional timeout", "claude", command({ event: "Stop", timeout: 1.5 })),
  refuseHost("refuses a text timeout", "claude", command({ event: "Stop", timeout: "30" })),
  refusal("refuses an infinite timeout", '{"name":"guard-shell","hosts":{"claude":{"event":"Stop","runner":"node","extension":"cjs","script":"x","timeout":1e999}}}'),
  { name: "defaults a missing timeout to 30 seconds", steps: [write(withHost("claude", command({ event: "Stop", timeout: undefined })))] },
  { name: "defaults a null timeout to 30 seconds", steps: [write(withHost("cursor", command({ event: "stop", timeout: null })))] },
  { name: "writes a custom timeout", steps: [write(withHost("copilot", command({ event: "agentStop", timeout: 120 })))] },

  // Matchers
  refuseHost("refuses a matcher on an event without one", "claude", command({ event: "Stop", matcher: "Bash" })),
  refuseHost("refuses a matcher on a Codex session end", "codex", command({ event: "SessionEnd", matcher: "x" })),
  refuseHost("refuses a matcher on a Copilot session start", "copilot", command({ event: "sessionStart", matcher: "bash" })),
  refuseHost("refuses an empty matcher", "claude", claudeWith({ matcher: "" }).hosts.claude),
  refuseHost("refuses a blank matcher", "claude", claudeWith({ matcher: "  " }).hosts.claude),
  refuseHost("refuses a matcher that is not a string", "claude", claudeWith({ matcher: 5 }).hosts.claude),
  refuseHost("refuses a multi-line matcher", "claude", claudeWith({ matcher: "Bash\nEdit" }).hosts.claude),
  refuseHost("refuses a matcher with a carriage return", "cursor", command({ event: "preToolUse", matcher: "a\rb" })),
  refuseHost("refuses an invalid pattern", "copilot", command({ event: "preToolUse", matcher: "bash(" })),
  { name: "writes a regular expression matcher", steps: [write(claudeWith({ matcher: "Edit|Write|mcp__.*" }))] },
  { name: "writes a Cursor matcher on a flat handler", steps: [write(withHost("cursor", command({ event: "postToolUse", matcher: "Shell" })))] },
  { name: "writes a Copilot matcher nowhere", steps: [write(withHost("copilot", command({ event: "postToolUse", matcher: "bash" })))] },
  { name: "writes a Kiro matcher", steps: [write(only("kiro"))] },
  { name: "writes Kiro without a matcher", steps: [write(withHost("kiro", command({ event: "Stop" })))] },
  { name: "writes a Claude event without a matcher", steps: [write(withHost("claude", command({ event: "UserPromptSubmit" })))] },
  { name: "writes an Antigravity tool event with a matcher group", steps: [write(only("antigravity"))] },
  { name: "writes an Antigravity tool event without a matcher", steps: [write(withHost("antigravity", command({ event: "PostToolUse" })))] },
  { name: "writes an Antigravity event without a matcher as bare handlers", steps: [write(withHost("antigravity", command({ event: "Stop" })))] },

  // Plugin hosts
  refuseHost("refuses a command field on a plugin host", "opencode", { plugin: PLUGIN, event: "x" }),
  refuseHost("refuses a plugin host without plugin", "kilo", {}),
  refuseHost("refuses a blank plugin", "opencode", { plugin: "  " }),
  refuseHost("refuses a plugin that is not a string", "kilo", { plugin: { id: 1 } }),
  { name: "writes a plugin verbatim and no script copy", steps: [write(only("claude", "opencode", "kilo"))] },
  { name: "writes plugin hosts alone", steps: [write({ name: "guard-shell", hosts: plugins })] },
  { name: "previews a plugin host", steps: [write({ name: "guard-shell", hosts: plugins }, "--plan")] },
  { name: "refuses to overwrite a changed plugin", steps: [write({ name: "guard-shell", hosts: plugins }), write({ name: "guard-shell", hosts: { opencode: { plugin: `${PLUGIN}// changed\n` } } })] },
  { name: "overwrites a changed plugin with --force", steps: [write({ name: "guard-shell", hosts: plugins }), write({ name: "guard-shell", hosts: { opencode: { plugin: `${PLUGIN}// changed\n` } } }, "--force")] },
  { name: "leaves an identical plugin unchanged", steps: [write({ name: "guard-shell", hosts: plugins }), write({ name: "guard-shell", hosts: plugins })] },
  { name: "treats a CRLF plugin checkout as the same file", setup: { ".opencode/plugins/guard-shell.js": PLUGIN.replaceAll("\n", "\r\n") }, steps: [write({ name: "guard-shell", hosts: { opencode: { plugin: PLUGIN } } })] },
  { name: "refuses to overwrite a foreign plugin file", setup: { ".kilo/plugin/guard-shell.js": "// mine\n" }, steps: [write({ name: "guard-shell", hosts: { kilo: { plugin: PLUGIN } } })] },

  // Create, per format
  { name: "writes every host", steps: [write(everyHost)] },
  { name: "previews without writing", steps: [write(everyHost, "--plan")] },
  { name: "previews and keeps the input", steps: [write(everyHost, "--plan"), write(everyHost)] },
  { name: "writes the grouped Claude format", steps: [write(only("claude"))] },
  { name: "writes the grouped Codex format", steps: [write(only("codex"))] },
  { name: "writes the flat Cursor format", steps: [write(only("cursor"))] },
  { name: "writes the whole Copilot file", steps: [write(only("copilot"))] },
  { name: "writes the keyed Antigravity format", steps: [write(only("antigravity"))] },
  { name: "writes the whole Kiro file", steps: [write(only("kiro"))] },
  { name: "gives each host its own script, runner and extension", steps: [write({ name: "guard-shell", hosts: { claude: command({ event: "Stop", script: "claude\n" }), kiro: command({ event: "Stop", runner: "python3", extension: "py", script: "kiro\n" }), antigravity: command({ event: "Stop", runner: "bash", extension: "sh", script: "echo hi\n" }) } })] },
  { name: "writes a script as given, without a final newline", steps: [write(withHost("claude", command({ event: "Stop", script: "echo no-newline" })))] },
  { name: "writes a runner with dots, dashes and digits", steps: [write(withHost("claude", command({ event: "Stop", runner: "python3.12-x_y" })))] },
  { name: "writes a short name", steps: [write({ name: "a", hosts: { copilot: command({ event: "agentStop" }) } })] },
  { name: "writes several events on the same host", steps: [write(withHost("claude", command({ event: "Stop" }))), write({ name: "other-hook", hosts: { claude: command({ event: "PostToolUse", matcher: "Edit" }) } })] },
  { name: "writes a second hook beside the first on every host", steps: [write(everyHost), write({ ...everyHost, name: "second-hook" })] },

  // Existing config, foreign entries kept
  {
    name: "keeps foreign Claude entries and their settings",
    setup: { [CLAUDE]: asFile({ permissions: { allow: ["Bash(ls)"] }, hooks: { PreToolUse: [{ matcher: "Bash", hooks: [foreign] }], Stop: [{ hooks: [foreign] }] } }) },
    steps: [write(only("claude")), remove("guard-shell")],
  },
  {
    name: "keeps foreign Cursor entries and their version",
    setup: { [CURSOR]: asFile({ version: 1, hooks: { stop: [{ command: "echo mine" }] } }) },
    steps: [write(only("cursor")), remove("guard-shell")],
  },
  {
    name: "adds the Cursor version to a config without one",
    setup: { [CURSOR]: asFile({ hooks: { stop: [{ command: "echo mine" }] } }) },
    steps: [write(only("cursor"))],
  },
  {
    name: "keeps a foreign Cursor version",
    setup: { [CURSOR]: asFile({ version: 2, hooks: {} }) },
    steps: [write(only("cursor"))],
  },
  {
    name: "keeps foreign Antigravity keys",
    setup: { [ANTIGRAVITY]: asFile({ "other-hook": { Stop: [foreign] } }) },
    steps: [write(only("antigravity")), remove("guard-shell")],
  },
  {
    name: "keeps foreign Codex entries",
    setup: { [CODEX]: asFile({ hooks: { PreToolUse: [{ matcher: "Edit", hooks: [foreign] }] } }) },
    steps: [write(only("codex")), remove("guard-shell")],
  },
  {
    name: "keeps a neighbour handler merged by hand into the group",
    setup: { [CLAUDE]: asFile({ hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: 'node "$CLAUDE_PROJECT_DIR"/.claude/hooks/guard-shell.cjs', timeout: 30 }, foreign] }] } }) },
    steps: [remove("guard-shell")],
  },
  {
    name: "owns a command that names its script with another extension",
    setup: { [CLAUDE]: asFile({ hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "python3 .claude/hooks/guard-shell.py" }, foreign] }] } }) },
    steps: [write(only("claude"), "--force")],
  },
  {
    name: "does not own another hook's script",
    setup: { [CLAUDE]: asFile({ hooks: { PreToolUse: [{ hooks: [{ type: "command", command: "node .claude/hooks/guard-shell-two.cjs" }, { type: "command", command: "node .cursor/hooks/guard-shell.cjs" }, { type: "command" }, { type: "command", command: 7 }] }] } }) },
    steps: [write(only("claude")), remove("guard-shell")],
  },
  {
    name: "keeps an empty event list owned by nobody",
    setup: { [CLAUDE]: asFile({ hooks: { Stop: [] } }) },
    steps: [write(only("claude")), remove("guard-shell")],
  },
  { name: "writes into an empty config object", setup: { [CLAUDE]: "{}" }, steps: [write(only("claude"))] },
  { name: "writes into a config with an empty hooks object", setup: { [CLAUDE]: asFile({ hooks: {} }) }, steps: [write(only("claude"))] },
  { name: "keeps the entries of a config written with CRLF", setup: { [CLAUDE]: asFile({ model: "opus" }).replaceAll("\n", "\r\n") }, steps: [write(only("claude"))] },
  { name: "writes into an empty Copilot object", setup: { [COPILOT]: "{}" }, steps: [write(only("copilot"))] },

  // Rerun and update
  { name: "leaves an identical rerun unchanged", steps: [write(everyHost), write(everyHost)] },
  { name: "treats a CRLF checkout as the same files", setup: { [CLAUDE]: asFile({ hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: 'node "$CLAUDE_PROJECT_DIR"/.claude/hooks/guard-shell.cjs', timeout: 30 }] }] } }).replaceAll("\n", "\r\n"), ".claude/hooks/guard-shell.cjs": SCRIPT.replaceAll("\n", "\r\n") }, steps: [write(only("claude"))] },
  { name: "refuses to change its own entry without --force", steps: [write(everyHost), write({ ...everyHost, hosts: { ...everyHost.hosts, claude: command({ event: "PostToolUse", matcher: "Edit" }) } })] },
  { name: "refuses to change a copy of the script without --force", steps: [write(everyHost), write({ ...everyHost, hosts: { ...everyHost.hosts, cursor: command({ event: "preToolUse", script: "changed\n" }) } })] },
  { name: "refuses to change a timeout without --force", steps: [write(everyHost), write({ ...everyHost, hosts: { ...everyHost.hosts, copilot: command({ event: "preToolUse", timeout: 60 }) } })] },
  { name: "previews an update without --force", steps: [write(everyHost), write({ ...everyHost, hosts: { ...everyHost.hosts, claude: command({ event: "PostToolUse", matcher: "Edit" }) } }, "--plan")] },
  { name: "updates with --force and keeps neighbours", setup: { [CLAUDE]: asFile({ hooks: { Stop: [{ hooks: [foreign] }] } }) }, steps: [write(everyHost), write({ ...everyHost, hosts: { ...everyHost.hosts, claude: command({ event: "PostToolUse", matcher: "Edit", script: "changed\n" }) } }, "--force")] },
  { name: "moves a hook to another event with --force", steps: [write(only("claude", "cursor", "antigravity", "kiro")), write({ ...only("claude", "cursor", "antigravity", "kiro"), hosts: { claude: command({ event: "Stop" }), cursor: command({ event: "stop" }), antigravity: command({ event: "Stop" }), kiro: command({ event: "Stop" }) } }, "--force")] },
  { name: "changes the extension with --force and leaves the old copy", steps: [write(only("claude")), write(withHost("claude", command({ event: "PreToolUse", matcher: "Bash", extension: "py", runner: "python3" })), "--force")] },
  { name: "refuses a foreign Copilot file without --force", setup: { [COPILOT]: asFile({ version: 1, hooks: { preToolUse: [{ type: "command", bash: "echo mine" }] } }) }, steps: [write(only("copilot"))] },
  { name: "overwrites a foreign Kiro file with --force", setup: { [KIRO]: asFile({ version: "v1", hooks: [{ name: "mine" }] }) }, steps: [write(only("kiro"), "--force")] },
  { name: "refuses an Antigravity key it did not write without --force", setup: { [ANTIGRAVITY]: asFile({ "guard-shell": { Stop: [foreign] } }) }, steps: [write(only("antigravity"))] },
  { name: "overwrites an Antigravity key with --force", setup: { [ANTIGRAVITY]: asFile({ "guard-shell": { Stop: [foreign] } }) }, steps: [write(only("antigravity"), "--force")] },
  { name: "refuses a hand-edited script copy without --force", setup: { ".claude/hooks/guard-shell.cjs": "mine\n" }, steps: [write(only("claude"))] },
  { name: "refuses everything when one update lacks --force", setup: { ".kiro/hooks/guard-shell.cjs": "mine\n" }, steps: [write(only("claude", "kiro"))] },

  // Native options
  { name: "refuses nativeOptions that is not an object", steps: [write({ ...hook, nativeOptions: [] })] },
  { name: "refuses nativeOptions that is null", steps: [write({ ...hook, nativeOptions: null })] },
  { name: "refuses nativeOptions that is text", steps: [write({ ...hook, nativeOptions: "fast" })] },
  { name: "refuses native options for an unselected host", steps: [write({ ...only("claude"), nativeOptions: { cursor: { failClosed: true } } })] },
  { name: "refuses native options for an unknown host", steps: [write({ ...hook, nativeOptions: { vim: {} } })] },
  { name: "refuses native options that are not an object", steps: [write({ ...hook, nativeOptions: { cursor: [] } })] },
  { name: "refuses native options that are null", steps: [write({ ...hook, nativeOptions: { codex: null } })] },
  { name: "refuses native options for a plugin host", steps: [write({ ...everyHost, nativeOptions: { kilo: { async: true } } })] },
  { name: "accepts empty native options for a plugin host", steps: [write({ ...everyHost, nativeOptions: { kilo: {}, opencode: {} } })] },
  ...["command", "timeout", "matcher", "hooks", "type", "args", "bash", "cwd", "timeoutSec", "version", "name", "trigger", "action", "shell", "event", "extension", "runner", "script", "plugin"]
    .map((field) => ({ name: `refuses the managed native option ${field}`, steps: [write({ ...hook, nativeOptions: { codex: { [field]: "x" } } })] })),
  { name: "refuses a native key that starts with a digit", steps: [write({ ...hook, nativeOptions: { claude: { "1bad": 1 } } })] },
  { name: "refuses a native key with a space", steps: [write({ ...hook, nativeOptions: { claude: { "bad key": 1 } } })] },
  { name: "refuses a native key with a leading underscore", steps: [write({ ...hook, nativeOptions: { claude: { _x: 1 } } })] },
  { name: "refuses a non-finite native value", steps: [write('{"name":"guard-shell","hosts":{"claude":{"event":"Stop","runner":"node","extension":"cjs","script":"x"}},"nativeOptions":{"claude":{"limit":1e999}}}')] },
  { name: "refuses a nested non-finite native value", steps: [write('{"name":"guard-shell","hosts":{"claude":{"event":"Stop","runner":"node","extension":"cjs","script":"x"}},"nativeOptions":{"claude":{"limit":{"deep":[1,{"n":-1e999}]}}}}')] },
  {
    name: "writes native options only to their host",
    steps: [write({
      ...hook,
      nativeOptions: {
        claude: { statusMessage: "Checking files", onFailure: "block" },
        codex: { statusMessage: "Reviewing the call" },
        cursor: { failClosed: true },
        copilot: { env: { AIDD_CHECK_MODE: "project" } },
        antigravity: { async: false },
        kiro: { enabled: false },
      },
    })],
  },
  { name: "previews native options", steps: [write({ ...hook, nativeOptions: { cursor: { failClosed: true }, kiro: { enabled: false } } }, "--plan")] },
  { name: "writes nested native values", steps: [write({ ...only("claude"), nativeOptions: { claude: { meta: { list: [1, "a", null, true, { k: [] }] }, empty: null } } })] },
  { name: "writes native options beside a Cursor matcher", steps: [write({ ...withHost("cursor", command({ event: "preToolUse", matcher: "Shell" }), {}), nativeOptions: { cursor: { failClosed: true } } })] },
  { name: "writes empty native options", steps: [write({ ...only("claude"), nativeOptions: { claude: {} } })] },
  { name: "reports native options as unchanged on a rerun", steps: [write({ ...only("claude"), nativeOptions: { claude: { statusMessage: "x" } } }), write({ ...only("claude"), nativeOptions: { claude: { statusMessage: "x" } } })] },
  { name: "refuses to drop a native option without --force", steps: [write({ ...only("claude"), nativeOptions: { claude: { statusMessage: "x" } } }), write(only("claude"))] },

  // Remove
  { name: "removes every format and its copies", steps: [write(everyHost), remove("guard-shell")] },
  { name: "previews a removal", steps: [write(everyHost), remove("guard-shell", "--plan")] },
  { name: "removal ignores --force", steps: [write(only("claude", "kiro")), remove("guard-shell", "--force")] },
  { name: "removes the grouped Claude entry and deletes the emptied config", steps: [write(only("claude")), remove("guard-shell")] },
  { name: "removes the grouped Codex entry and deletes the emptied config", steps: [write(only("codex")), remove("guard-shell")] },
  { name: "removes the flat Cursor entry and deletes a config left with its version", steps: [write(only("cursor")), remove("guard-shell")] },
  { name: "removes the Copilot file", steps: [write(only("copilot")), remove("guard-shell")] },
  { name: "removes the Antigravity key and deletes the emptied config", steps: [write(only("antigravity")), remove("guard-shell")] },
  { name: "removes the Kiro file", steps: [write(only("kiro")), remove("guard-shell")] },
  { name: "removes the plugin files", steps: [write({ name: "guard-shell", hosts: plugins }), remove("guard-shell")] },
  { name: "removes an emptied config but keeps a settings file with other keys", setup: { [CLAUDE]: asFile({ model: "opus" }) }, steps: [write(only("claude")), remove("guard-shell")] },
  { name: "removes an event list left empty and keeps the others", setup: { [CLAUDE]: asFile({ hooks: { Stop: [{ hooks: [foreign] }] } }) }, steps: [write(only("claude")), remove("guard-shell")] },
  { name: "removes the hooks map only when emptied", setup: { [CLAUDE]: asFile({ hooks: { PreToolUse: [] } }) }, steps: [write(only("claude")), remove("guard-shell")] },
  { name: "removes a Cursor entry and keeps its neighbours in the same event", setup: { [CURSOR]: asFile({ version: 1, hooks: { preToolUse: [{ command: "echo mine" }] } }) }, steps: [write(only("cursor")), remove("guard-shell")] },
  { name: "keeps a Cursor config that has another key", setup: { [CURSOR]: asFile({ version: 1, other: true }) }, steps: [write(only("cursor")), remove("guard-shell")] },
  { name: "removal of an unknown hook changes nothing", setup: { [CLAUDE]: asFile({ hooks: { Stop: [{ hooks: [foreign] }] } }) }, steps: [remove("not-there")] },
  { name: "removal in an empty project changes nothing", steps: [remove("guard-shell")] },
  { name: "removal refuses a name not kebab-case", steps: [remove("Guard_Shell")] },
  { name: "removal refuses an empty-looking name", steps: [remove("-")] },
  {
    name: "removes copies of every extension and keeps the rest",
    setup: {
      ".claude/hooks/guard-shell.cjs": "a",
      ".claude/hooks/guard-shell.py": "b",
      ".claude/hooks/guard-shell.sh": "c",
      ".claude/hooks/guard-shell.json": "{}",
      ".claude/hooks/guard-shell.Rb": "d",
      ".claude/hooks/guard-shell.tar.gz": "e",
      ".claude/hooks/guard-shell-two.cjs": "f",
      ".claude/hooks/guard-shell": "g",
      ".claude/hooks/other.cjs": "h",
      ".cursor/hooks/guard-shell.js": "i",
      ".github/hooks/guard-shell.py": "j",
      ".github/hooks/guard-shell.json": asFile({ version: 1, hooks: { preToolUse: [{ type: "command", bash: "node .github/hooks/guard-shell.py", cwd: ".", timeoutSec: 30 }] } }),
    },
    steps: [remove("guard-shell")],
  },
  { name: "removes a copy with no config", setup: { ".kiro/hooks/guard-shell.cjs": "x", ".agents/hooks/guard-shell.cjs": "y" }, steps: [remove("guard-shell")] },
  { name: "removes a Copilot file left empty", setup: { [COPILOT]: "{}" }, steps: [remove("guard-shell")] },
  { name: "removes a hand-written Kiro file", setup: { [KIRO]: asFile({ hello: "world" }) }, steps: [remove("guard-shell")] },
  { name: "removes by name only the matching Antigravity key", setup: { [ANTIGRAVITY]: asFile({ "guard-shell": {}, other: {} }) }, steps: [remove("guard-shell")] },
  { name: "removes a plugin file that is a directory", setup: { ".opencode/plugins/guard-shell.js/keep": "x" }, steps: [remove("guard-shell")] },

  // Invalid configs
  { name: "refuses a Claude config that is not JSON", setup: { [CLAUDE]: "{ // comment\n}" }, steps: [write(only("claude"))] },
  { name: "refuses an empty Claude config", setup: { [CLAUDE]: "" }, steps: [write(only("claude"))] },
  { name: "removal refuses a config that is not JSON", setup: { [CODEX]: "nope" }, steps: [remove("guard-shell")] },
  { name: "refuses a Claude config that is an array", setup: { [CLAUDE]: "[]" }, steps: [write(only("claude"))] },
  { name: "refuses a Claude config that is null", setup: { [CLAUDE]: "null" }, steps: [write(only("claude"))] },
  { name: "refuses a Claude hooks that is an array", setup: { [CLAUDE]: asFile({ hooks: [] }) }, steps: [write(only("claude"))] },
  { name: "refuses a Claude event that is not a list", setup: { [CLAUDE]: asFile({ hooks: { Stop: {} } }) }, steps: [write(only("claude"))] },
  { name: "refuses a Claude group that is not an object", setup: { [CLAUDE]: asFile({ hooks: { Stop: ["x"] } }) }, steps: [write(only("claude"))] },
  { name: "refuses a Claude group without handlers", setup: { [CLAUDE]: asFile({ hooks: { Stop: [{ matcher: "x" }] } }) }, steps: [write(only("claude"))] },
  { name: "refuses a Codex config of the wrong shape", setup: { [CODEX]: asFile({ hooks: { Stop: [{ hooks: "x" }] } }) }, steps: [write(only("codex"))] },
  { name: "refuses a Cursor config that is a list", setup: { [CURSOR]: "[1]" }, steps: [write(only("cursor"))] },
  { name: "refuses a Cursor handler that is not an object", setup: { [CURSOR]: asFile({ hooks: { stop: ["echo"] } }) }, steps: [write(only("cursor"))] },
  { name: "refuses a Cursor event that is not a list", setup: { [CURSOR]: asFile({ hooks: { stop: "echo" } }) }, steps: [write(only("cursor"))] },
  { name: "removal refuses a Cursor config of the wrong shape", setup: { [CURSOR]: asFile({ hooks: [] }) }, steps: [remove("guard-shell")] },
  { name: "refuses an Antigravity key that is not an object", setup: { [ANTIGRAVITY]: asFile({ "other-hook": "x" }) }, steps: [write(only("antigravity"))] },
  { name: "refuses an Antigravity config that is a list", setup: { [ANTIGRAVITY]: "[]" }, steps: [write(only("antigravity"))] },
  { name: "refuses a Copilot file that is a list", setup: { [COPILOT]: "[]" }, steps: [write(only("copilot"))] },
  { name: "refuses a Kiro file that is not JSON", setup: { [KIRO]: "{" }, steps: [write(only("kiro"))] },
  { name: "refuses a Kiro file that is a string", setup: { [KIRO]: '"x"' }, steps: [write(only("kiro"))] },
  { name: "refuses an invalid config before writing any other host", setup: { [KIRO]: "{" }, steps: [write(only("claude", "kiro"))] },

  // Filesystem
  { name: "refuses a symlink on the way to a config", setup: { elsewhere: { dir: true }, ".claude": { symlink: "elsewhere" } }, steps: [write(only("claude"))] },
  { name: "refuses a symlinked config file", setup: { "other.json": "{}", [CLAUDE]: { symlink: "../other.json" } }, steps: [write(only("claude"))] },
  { name: "refuses a symlinked script copy", setup: { "other.cjs": "x", ".claude/hooks/guard-shell.cjs": { symlink: "../../other.cjs" } }, steps: [write(only("claude"), "--force")] },
  { name: "refuses a symlinked hooks folder for a copy", setup: { elsewhere: { dir: true }, ".kiro/hooks": { symlink: "../elsewhere" } }, steps: [write(only("kiro"))] },
  { name: "refuses a symlinked plugin folder", setup: { elsewhere: { dir: true }, ".kilo": { symlink: "elsewhere" } }, steps: [write({ name: "guard-shell", hosts: { kilo: { plugin: PLUGIN } } })] },
  { name: "removal refuses a symlinked config", setup: { "other.json": "{}", [CODEX]: { symlink: "../other.json" } }, steps: [remove("guard-shell")] },
  { name: "removal refuses a symlinked hooks folder", setup: { elsewhere: { "guard-shell.cjs": "x" }, ".cursor/hooks": { symlink: "../elsewhere" } }, steps: [remove("guard-shell")] },
  { name: "removal refuses a symlinked plugin", setup: { "other.js": "x", ".opencode/plugins/guard-shell.js": { symlink: "../../other.js" } }, steps: [remove("guard-shell")] },
  { name: "fails when a folder on the way is a file", setup: { ".claude": "not a folder" }, steps: [write(only("claude", "cursor"))] },
  { name: "fails when a plugin folder on the way is a file", setup: { ".opencode": "not a folder" }, steps: [write({ name: "guard-shell", hosts: plugins })] },
  { name: "fails when a folder on the way cannot be searched", setup: { ".claude/hooks": { dir: true }, ".claude": { mode: 0o000 } }, steps: [write(only("claude"))] },
  { name: "fails when the existing config cannot be read", setup: { [CLAUDE]: { content: "{}", mode: 0o000 } }, steps: [write(only("claude"))] },
  { name: "fails when the existing script copy cannot be read", setup: { ".claude/hooks/guard-shell.cjs": { content: "x", mode: 0o000 } }, steps: [write(only("claude"))] },
  { name: "fails when the config is a folder", setup: { [CLAUDE]: { dir: true } }, steps: [write(only("claude"))] },
  { name: "fails when the target folder is read-only", setup: { ".kiro/hooks": { dir: true, mode: 0o555 } }, steps: [write(only("claude", "kiro"))] },
  { name: "fails when the config folder is read-only", setup: { ".codex": { dir: true, mode: 0o555 } }, steps: [write(only("claude", "codex"))] },
  { name: "fails when the hooks folder cannot be listed on removal", setup: { ".claude/hooks/guard-shell.cjs": "x", ".claude/hooks": { mode: 0o000 } }, steps: [remove("guard-shell")] },
  { name: "fails when the config cannot be read on removal", setup: { [CODEX]: { content: "{}", mode: 0o000 } }, steps: [remove("guard-shell")] },
  { name: "fails when a copy cannot be deleted", setup: { ".cursor/hooks/guard-shell.cjs": "x", ".cursor/hooks": { mode: 0o555 } }, steps: [remove("guard-shell")] },
  { name: "fails when the hooks folder on removal is a file", setup: { ".claude/hooks": "x" }, steps: [remove("guard-shell")] },
];
