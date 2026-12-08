// Characterization corpus for write-command.cjs: every option, refusal, host and file state it handles.
const ALL = "claude,cursor,copilot,opencode,kilo";
const command = {
  name: "ship-release",
  description: "Cuts a release from the current branch.",
  "argument-hint": "version",
  model: "sonnet",
  agent: "build",
  body: "# Ship release\n\nTag version $ARGUMENTS.\n",
};
const write = (input, tools = ALL, ...extra) => ({ input, args: ["--project", "$PROJECT", "--tools", tools, "--input", "$INPUT", ...extra] });
const args = (...list) => ({ args: list });
const refusal = (name, input, tools = ALL) => ({ name, steps: [write(input, tools)] });

module.exports = [
  // Usage
  { name: "usage: no option", steps: [args()] },
  { name: "usage: unknown option", steps: [args("--project", "$PROJECT", "--tools", ALL, "--input", "$INPUT", "--dry")] },
  { name: "usage: repeated option", steps: [args("--plan", "--plan")] },
  { name: "usage: missing value at the end", steps: [args("--project")] },
  { name: "usage: value that is an option", steps: [args("--project", "--tools")] },
  { name: "usage: missing required option", steps: [args("--project", "$PROJECT", "--tools", ALL)] },

  // Project and tools
  { name: "refuses a relative project", steps: [args("--project", "project", "--tools", ALL, "--input", "$INPUT")] },
  { name: "refuses a missing project", steps: [args("--project", "$PROJECT/absent", "--tools", ALL, "--input", "$INPUT")] },
  { name: "refuses a project that is a file", setup: { file: "x" }, steps: [{ input: command, ...args("--project", "$PROJECT/file", "--tools", ALL, "--input", "$INPUT") }] },
  { name: "refuses a project reached through a symlink", setup: { real: { dir: true }, link: { symlink: "real" } }, steps: [write(command, ALL), args("--project", "$PROJECT/link", "--tools", ALL, "--input", "$INPUT")] },
  refusal("refuses an unknown tool", command, "claude,codex"),
  { name: "refuses an unreadable input", steps: [args("--project", "$PROJECT", "--tools", ALL, "--input", "$PROJECT/absent.json")] },
  refusal("refuses input that is not JSON", "{ not json"),

  // Request shape
  refusal("refuses an array request", []),
  refusal("refuses a null request", null),
  refusal("refuses a name not kebab-case", { ...command, name: "Ship_Release" }),
  refusal("refuses a missing name", { ...command, name: undefined }),
  refusal("refuses an empty description", { ...command, description: " " }),
  refusal("refuses a multi-line description", { ...command, description: "One.\nTwo." }),
  refusal("refuses an empty body", { ...command, body: "  " }),
  refusal("refuses a command breaking its contract", { ...command, body: "Tag version $ARGUMENTS.\n" }),
  { name: "previews a command breaking its contract", steps: [write({ ...command, body: "Tag version $ARGUMENTS.\n" }, ALL, "--plan")] },
  refusal("refuses a field with a number", { ...command, context: 1 }),
  refusal("refuses a field with a line break", { ...command, model: "a\nb" }),
  refusal("refuses a non-boolean disable-model-invocation", { ...command, "disable-model-invocation": "yes" }),

  // Native options
  refusal("refuses nativeOptions that is not an object", { ...command, nativeOptions: [] }),
  refusal("refuses native options for an unselected tool", { ...command, nativeOptions: { copilot: { tools: [] } } }, "claude"),
  refusal("refuses native options that are not an object", { ...command, nativeOptions: { kilo: "high" } }),
  refusal("refuses native options for Cursor", { ...command, nativeOptions: { cursor: { mode: "fast" } } }),
  refusal("refuses an invalid native key", { ...command, nativeOptions: { claude: { "bad key": 1 } } }),
  refusal("refuses a native key the writer manages", { ...command, nativeOptions: { kilo: { body: "x" } } }),
  refusal("refuses a native number JSON cannot write back", `{"name":"ship-release","description":"Cuts a release.","body":"# Ship\\n","nativeOptions":{"kilo":{"steps":1e999}}}`),
  refusal("refuses a nested native number JSON cannot write back", `{"name":"ship-release","description":"Cuts a release.","body":"# Ship\\n","nativeOptions":{"kilo":{"limits":{"max":[1,-1e999]}}}}`),
  refusal("refuses a native key the host maps", { ...command, nativeOptions: { kilo: { model: "x" } } }),
  {
    name: "writes native options only to their host",
    steps: [write({ ...command, nativeOptions: { claude: { context: "fork" }, copilot: { tools: ["search/codebase"] }, opencode: { subtask: true }, kilo: { variant: "high", subtask: false, steps: 3 }, cursor: {} } })],
  },

  // Rendering
  { name: "writes every host", steps: [write(command)] },
  { name: "previews without writing", steps: [write(command, ALL, "--plan")] },
  { name: "orders and deduplicates the tools", steps: [write(command, "kilo,claude,kilo")] },
  { name: "adds a final newline to the body", steps: [write({ ...command, body: "# Ship\n\nGo." })] },
  {
    name: "quotes YAML values that would not read back",
    steps: [write({ ...command, description: "true", "argument-hint": "a: b", model: "trailing ", agent: "#hash", "disable-model-invocation": true }, "claude,copilot")],
  },
  { name: "reports fields a host drops", steps: [write({ ...command, "allowed-tools": "Bash(git *)", extra: "kept nowhere" })] },
  { name: "writes Cursor without frontmatter", steps: [write(command, "cursor")] },

  // Existing files
  { name: "leaves an identical file unchanged", steps: [write(command), write(command)] },
  {
    name: "treats a CRLF checkout as the same file",
    setup: { ".claude/commands/ship-release.md": "---\r\ndescription: Cuts a release from the current branch.\r\nargument-hint: version\r\nmodel: sonnet\r\n---\r\n\r\n# Ship release\r\n\r\nTag version $ARGUMENTS.\r\n" },
    steps: [write(command, "claude")],
  },
  { name: "refuses to overwrite without --force", steps: [write(command), write({ ...command, model: "opus" })] },
  { name: "overwrites with --force", steps: [write(command), write({ ...command, model: "opus" }, ALL, "--force")] },
  { name: "previews an update without --force", steps: [write(command), write({ ...command, model: "opus" }, ALL, "--plan")] },

  // Filesystem
  { name: "refuses a symlink on the way", setup: { elsewhere: { dir: true }, ".claude": { symlink: "elsewhere" } }, steps: [write(command, "claude")] },
  { name: "refuses a symlinked target file", setup: { ".claude/commands/ship-release.md": { symlink: "../../other.md" }, "other.md": "x" }, steps: [write(command, "claude")] },
  { name: "fails when a folder on the way is a file", setup: { ".claude": "not a folder" }, steps: [write(command, "claude,kilo")] },
  { name: "fails when a folder on the way cannot be searched", setup: { ".claude/commands": { dir: true }, ".claude": { mode: 0o000 } }, steps: [write(command, "claude")] },
  { name: "fails when the existing file cannot be read", setup: { ".claude/commands/ship-release.md": { content: "x", mode: 0o000 } }, steps: [write(command, "claude")] },
  { name: "fails when the target folder is read-only", setup: { ".kilo/commands": { dir: true, mode: 0o555 } }, steps: [write(command, "claude,kilo")] },
];
