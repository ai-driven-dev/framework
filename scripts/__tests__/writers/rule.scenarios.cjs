// Characterization corpus for write-rule.cjs: every option, refusal, host, legacy format and file state it handles.
const { createHash } = require("node:crypto");

const sha = (text) => createHash("sha256").update(text).digest("hex");
const NATIVE = "claude,cursor,copilot,antigravity";
const rule = { category: "01-standards", slug: "1-naming", description: "Naming", paths: ["src/**/*.ts", "test/**/*.ts"], body: "# Naming\n\n- Keep names clear.\n" };
const SRC = "aidd_docs/rules/01-standards/1-naming.md";
const CLAUDE = ".claude/rules/01-standards/1-naming.md";
const CURSOR = ".cursor/rules/01-standards/1-naming.mdc";
const COPILOT = ".github/instructions/01-standards/1-naming.instructions.md";
const LEGACY_COPILOT = ".github/instructions/01-naming.instructions.md";
const AGY = ".agents/rules/01-standards-1-naming.md";
const LEGACY_AGY = ".agents/rules/1-naming.md";
const KILO = ".kilo/rules/01-standards/1-naming.md";
const LEGACY_KILO = ".kilo/rules/01-standards-1-naming.md";
const OPENCODE = ".opencode/rules/01-standards/1-naming.md";
const LEGACY_OPENCODE = ".opencode/rules/01-standards-1-naming.md";
const REMOVE = ["--remove", "01-standards/1-naming"];
const START = "<!-- aidd_rules:start -->";
const END = "<!-- aidd_rules:end -->";
const INTRO = "Before editing a file, read each rule whose scope matches it.";
const meta = (extra = {}) => JSON.stringify({ version: 1, category: "01-standards", slug: "1-naming", description: "Naming", paths: [], targets: ["codex"], ...extra });
const legacyOutput = (text, file) => `${text}\n<!-- aidd_rule_output:path=${file} sha256=${sha(text)} -->\n`;

const write = (input, tools = "claude", ...extra) => ({ input, args: ["--project", "$PROJECT", "--tools", tools, "--input", "$INPUT", ...extra] });
const args = (...list) => ({ args: list });
const project = (...list) => args("--project", "$PROJECT", ...list);
const publish = (...extra) => project("--publish", ...extra);
const remove = (...extra) => project(...REMOVE, ...extra);
const refusal = (name, input, tools = "claude") => ({ name, steps: [write(input, tools)] });
const source = (targets, extra = "") => `---\ndescription: "Naming"\n${extra}targets: [${targets}]\n---\n\n${rule.body}`;
const scopedSource = (targets) => source(targets, `paths:\n  - "src/**/*.ts"\n  - "test/**/*.ts"\n`);
const withSource = (text) => ({ [SRC]: text });
const indexBlock = (lines) => `${START}\n${INTRO}\n\n${lines}\n${END}\n`;
const NAMING_LINE = `- all files: [Naming](${SRC})`;
const signedBlock = (separator, payload = `## Naming\nApplies to: all files.\n\n${rule.body}`) => `<!-- aidd_rules:start sha256=${sha(`separator=${separator}\n${payload}`)} separator=${separator} -->\n${payload}${END}\n`;
const codexSource = withSource(`<!-- aidd_rule:${meta()} -->\n${rule.body}`);
const kiloCrlf = ["{", "\t// before", '\t"instructions": [', '\t\t"first.md", // comment on first', '\t\t"first.md",', "\t\t// before closing", "\t],", '\t"other": { "enabled": true, },', "}", ""].join("\r\n");

module.exports = [
  // Usage
  { name: "usage: no option", steps: [args()] },
  { name: "usage: unknown option", steps: [publish("--check")] },
  { name: "usage: unknown positional", steps: [args("publish")] },
  { name: "usage: repeated option", steps: [args("--plan", "--plan")] },
  { name: "usage: repeated value option", steps: [project("--project", "$PROJECT", "--publish")] },
  { name: "usage: missing value at the end", steps: [args("--project")] },
  { name: "usage: value that is an option", steps: [args("--project", "--publish")] },
  { name: "usage: project is required", steps: [args("--publish")] },
  { name: "usage: no action", steps: [project("--tools", "claude")] },
  { name: "usage: two actions", steps: [project("--publish", ...REMOVE)] },
  { name: "usage: input needs tools", steps: [{ input: rule, args: ["--project", "$PROJECT", "--input", "$INPUT"] }] },
  { name: "usage: plan alone has no action", steps: [project("--plan")] },

  // Project and input
  { name: "refuses a relative project", steps: [args("--project", "project", "--publish")] },
  { name: "refuses a missing project", steps: [args("--project", "$PROJECT/absent", "--publish")] },
  { name: "refuses a project that is a file", setup: { file: "x" }, steps: [args("--project", "$PROJECT/file", "--publish")] },
  { name: "refuses a project reached through a symlink", setup: { real: { dir: true }, link: { symlink: "real" } }, steps: [args("--project", "$PROJECT/link", "--publish")] },
  { name: "refuses an unreadable input", steps: [args("--project", "$PROJECT", "--tools", "claude", "--input", "$PROJECT/absent.json")] },
  refusal("refuses input that is not JSON", "{ not json"),
  refusal("refuses an array request", []),
  refusal("refuses a null request", null),
  refusal("refuses a request key it does not know", { ...rule, targets: ["claude"] }),

  // Tools
  refusal("refuses an unknown tool", rule, "claude,nope"),
  refusal("refuses an empty tool entry", rule, "claude,"),
  { name: "orders and deduplicates the tools", steps: [write(rule, "kiro,claude,kiro,cursor")] },
  { name: "writes every copy host with a scoped rule", steps: [write(rule, "claude,cursor,copilot,antigravity,opencode,kilo,kiro")] },
  { name: "writes every copy host with an all-files rule", steps: [write({ ...rule, paths: undefined }, "claude,cursor,copilot,antigravity,opencode,kilo,kiro")] },
  { name: "indexes codex and kimi without a copy", steps: [write(rule, "codex,kimi")] },
  { name: "writes every host at once", steps: [write(rule, "claude,cursor,copilot,antigravity,codex,opencode,kilo,kiro,kimi")] },
  { name: "previews without writing", steps: [write(rule, "claude,codex,kilo", "--plan")] },
  { name: "ends a body without a final newline", steps: [write({ ...rule, body: "# Naming\n\n- Keep names clear." }, "claude,kilo"), write({ ...rule, body: "# Naming\n\n- Keep names clear." }, "claude,kilo")] },

  // Request shape
  refusal("refuses a missing category", { ...rule, category: undefined }),
  refusal("refuses an unknown category", { ...rule, category: "01-nope" }),
  refusal("refuses a slug digit that mismatches its category", { ...rule, slug: "2-naming" }),
  refusal("refuses a traversal slug", { ...rule, slug: "../escape" }),
  refusal("refuses a slug that is not a string", { ...rule, slug: 1 }),
  refusal("refuses an uppercase slug", { ...rule, slug: "1-Naming" }),
  refusal("accepts a slug with dots and at signs", { ...rule, slug: "1-a.b@c-d" }),
  refusal("refuses a missing description", { ...rule, description: undefined }),
  refusal("refuses an empty description", { ...rule, description: "  " }),
  refusal("refuses a multi-line description", { ...rule, description: "a\nb" }),
  refusal("refuses a description with a carriage return", { ...rule, description: "a\rb" }),
  refusal("refuses a description that is not a string", { ...rule, description: 3 }),
  refusal("refuses an empty body", { ...rule, body: "  \n" }),
  refusal("refuses a body that is not a string", { ...rule, body: 3 }),
  refusal("refuses a body without a title heading", { ...rule, body: "Keep names clear.\n" }),
  refusal("refuses paths that are not an array", { ...rule, paths: "src/**" }),
  refusal("refuses a path that is not a string", { ...rule, paths: [1] }),
  refusal("refuses an empty path", { ...rule, paths: [""] }),
  refusal("refuses a comma in a path", { ...rule, paths: ["src/a,b.ts"] }),
  refusal("refuses a newline in a path", { ...rule, paths: ["src/a\nb.ts"] }),
  refusal("refuses an unclosed brace in a path", { ...rule, paths: ["src/{a,b.ts"] }),
  { name: "expands an empty brace alternative", steps: [write({ ...rule, paths: ["src/{a,}.ts"] }, "claude")] },
  { name: "expands brace globs, nested braces included, and deduplicates", steps: [write({ ...rule, paths: ["src/**/*.{ts,tsx}", "t/{a,b{1,2}}.js", "t/a.js"] }, "claude,cursor,copilot,antigravity,kiro")] },
  { name: "accepts a request without paths", steps: [write({ ...rule, paths: undefined }, "claude,cursor")] },
  { name: "accepts a crlf body", steps: [write({ ...rule, body: "# Naming\r\n\r\nText\r\n" }, "claude")] },

  // Native options
  refusal("refuses nativeOptions that is not an object", { ...rule, nativeOptions: [] }),
  refusal("refuses nativeOptions that is null", { ...rule, nativeOptions: null }),
  refusal("refuses native options for an unselected tool", { ...rule, nativeOptions: { copilot: { excludeAgent: "code-review" } } }, "cursor"),
  refusal("refuses native options that are not an object", { ...rule, nativeOptions: { copilot: [] } }, "copilot"),
  refusal("refuses native options for a host without frontmatter", { ...rule, nativeOptions: { kilo: { description: "Scope" } } }, "kilo,opencode"),
  refusal("refuses native options for codex", { ...rule, nativeOptions: { codex: { description: "Scope" } } }, "codex"),
  refusal("refuses an invalid native key", { ...rule, nativeOptions: { claude: { "bad key": 1 } } }),
  refusal("refuses a native value that is not finite", `{"category":"01-standards","slug":"1-naming","description":"Naming","body":"# Naming\\n","nativeOptions":{"claude":{"tone":{"depth":[1e999]}}}}`),
  refusal("refuses a native key the writer manages", { ...rule, nativeOptions: { copilot: { applyTo: "**" } } }, "copilot"),
  refusal("refuses a managed field of every host", { ...rule, nativeOptions: { cursor: { globs: "x" } } }, "cursor"),
  { name: "accepts empty native options for a host without frontmatter", steps: [write({ ...rule, nativeOptions: { kilo: {}, claude: {} } }, "claude,kilo")] },
  {
    name: "writes native options only to their host and keeps them on republish",
    steps: [
      write({ ...rule, nativeOptions: { copilot: { excludeAgent: "code-review" }, claude: { effort: 3, nested: { a: [1, "b", null, true] } } } }, "copilot,cursor,claude"),
      write({ ...rule, description: "Updated naming" }, "cursor"),
      publish(),
      write({ ...rule, nativeOptions: { claude: { effort: 4 } } }, "claude"),
    ],
  },

  // Conflicts and prior state
  { name: "re-run changes nothing", steps: [write(rule, NATIVE), write(rule, NATIVE)] },
  { name: "updating a rule rewrites its own previous copies", steps: [write(rule, NATIVE), write({ ...rule, body: "# Naming\n\n- New.\n" }, NATIVE)] },
  { name: "targets only grow across requests", steps: [write(rule, "claude"), write(rule, "cursor"), write({ ...rule, description: "Again" }, "copilot")] },
  {
    name: "a hand-edited copy conflicts, plans, then forces",
    setup: { [CURSOR]: "mine\n" },
    steps: [write(rule, NATIVE, "--plan"), write(rule, NATIVE), write(rule, NATIVE, "--force")],
  },
  { name: "a hand-edited source conflicts on stale copies until forced", steps: [write(rule, NATIVE), { args: ["--project", "$PROJECT", "--publish", "--plan"], after: { [SRC]: scopedSource("claude, cursor, copilot, antigravity").replace("Keep names clear", "Edited") } }, publish(), publish("--force")] },
  { name: "a prior copy equal to the prior render is not a conflict", steps: [write(rule, "claude,kilo"), write({ ...rule, paths: [] }, "claude,kilo")] },
  { name: "a signed legacy copy is migrated silently", setup: { [CLAUDE]: legacyOutput(`---\npaths:\n  - "old/**"\n---\nOld body\n`, CLAUDE) }, steps: [write(rule, "claude")] },
  { name: "a legacy copy signed for another path conflicts", setup: { [CLAUDE]: legacyOutput(`---\npaths:\n  - "old/**"\n---\nOld body\n`, CURSOR) }, steps: [write(rule, "claude"), write(rule, "claude", "--force")] },
  { name: "a legacy copy with a wrong hash conflicts", setup: { [CLAUDE]: `Old body\n\n<!-- aidd_rule_output:path=${CLAUDE} sha256=${"0".repeat(64)} -->\n` }, steps: [write(rule, "claude")] },
  { name: "a legacy copy trailer must close the file", setup: { [CLAUDE]: `${legacyOutput("Old\n", CLAUDE)}more\n` }, steps: [write(rule, "claude")] },
  { name: "a hand-edited copy with the same content as wanted is not a conflict", setup: { [CLAUDE]: `---\npaths:\n  - "src/**/*.ts"\n  - "test/**/*.ts"\n---\n${rule.body}` }, steps: [write(rule, "claude")] },
  { name: "reads a crlf checkout as its own output", setup: crlfProject(), steps: [publish("--plan"), publish(), remove()] },

  // Publish
  { name: "publish with no rule is a no-op", steps: [publish()] },
  { name: "publish keeps each rule's own hosts", steps: [write(rule, "claude"), write({ ...rule, slug: "1-other" }, "cursor,codex"), publish("--plan"), publish(), project("--tools", "copilot", "--publish", "--plan")] },
  { name: "publish with tools adds hosts to every rule", steps: [write(rule, "claude"), write({ ...rule, slug: "1-other", paths: [] }, "cursor"), project("--tools", "copilot,codex", "--publish")] },
  { name: "publish recreates a deleted copy", steps: [write(rule, "claude,cursor"), { args: ["--project", "$PROJECT", "--publish", "--plan"], after: { [CLAUDE]: "stale\n" } }, publish()] },
  { name: "publish restores a removed opencode config entry", steps: [write(rule, "opencode"), publish("--plan"), { args: ["--project", "$PROJECT", "--publish", "--plan"], after: { "opencode.json": "{}\n" } }, publish()] },
  { name: "publish refuses a source that is not a rule file", setup: withSource("plain text\n"), steps: [publish()] },
  { name: "publish ignores a file that is not markdown", setup: { "aidd_docs/rules/01-standards/notes.txt": "x" }, steps: [publish()] },
  { name: "publish refuses a legacy header whose identity is not its path", setup: { "aidd_docs/rules/01-standards/1-other.md": `<!-- aidd_rule:${meta()} -->\n${rule.body}` }, steps: [publish()] },
  { name: "publish refuses a source file name with a backslash", setup: { "aidd_docs/rules/01-standards/a\\b.md": source("claude") }, steps: [publish()] },
  { name: "publish refuses a category folder name with a backslash", setup: { "aidd_docs/rules/a\\b/1-naming.md": source("claude") }, steps: [publish()] },
  { name: "publish reads a source by its path identity", setup: { "aidd_docs/rules/01-standards/1-other.md": source("claude") }, steps: [publish()] },
  { name: "publish refuses a source in the wrong category folder", setup: { "aidd_docs/rules/02-quality/1-naming.md": source("claude") }, steps: [publish()] },
  { name: "publish refuses a source line it cannot parse", setup: withSource(`---\ndescription: "Naming"\nbogus: 1\ntargets: [claude]\n---\n\n${rule.body}`), steps: [publish()] },
  { name: "publish refuses a source description that is not JSON", setup: withSource(`---\ndescription: Naming\ntargets: [claude]\n---\n\n${rule.body}`), steps: [publish()] },
  { name: "publish refuses a source glob that is not JSON", setup: withSource(`---\ndescription: "Naming"\npaths:\n  - src/**\ntargets: [claude]\n---\n\n${rule.body}`), steps: [publish()] },
  { name: "publish refuses a source with an unknown target", setup: withSource(source("claude, nope")), steps: [publish()] },
  { name: "publish reads a source without targets", setup: withSource(`---\ndescription: "Naming"\ntargets: []\n---\n\n${rule.body}`), steps: [publish(), project("--tools", "claude", "--publish")] },
  { name: "publish reads a source with no targets line", setup: withSource(`---\ndescription: "Naming"\n---\n\n${rule.body}`), steps: [project("--tools", "claude", "--publish")] },
  { name: "publish reads source paths and native options", setup: withSource(source("copilot, claude", `paths:\n  - "a/**"\n  - "b/{c,d}"\nnativeOptions: {"copilot":{"excludeAgent":"code-review"},"claude":{}}\n`)), steps: [publish()] },
  { name: "publish refuses a repeated nativeOptions line", setup: withSource(source("claude", `nativeOptions: {"claude":{"a":1}}\nnativeOptions: {"claude":{"a":2}}\n`)), steps: [publish()] },
  { name: "publish refuses a source nativeOptions that is not JSON", setup: withSource(source("claude", "nativeOptions: nope\n")), steps: [publish()] },
  { name: "publish refuses a source that breaks the native options rules", setup: withSource(source("claude", `nativeOptions: {"cursor":{"x":1}}\n`)), steps: [publish()] },
  { name: "publish converts a legacy header source", setup: withSource(`<!-- aidd_rule:${meta({ paths: ["src/**"], targets: ["claude"] })} -->\n${rule.body}`), steps: [publish(), publish()] },
  { name: "publish converts a legacy header source without paths or targets", setup: withSource(`<!-- aidd_rule:${JSON.stringify({ category: "01-standards", slug: "1-naming", description: "Naming" })} -->\n${rule.body}`), steps: [project("--tools", "claude", "--publish")] },
  { name: "publish refuses a legacy header that is not JSON", setup: withSource(`<!-- aidd_rule:{nope -->\n${rule.body}`), steps: [publish()] },
  { name: "publish reads a crlf source", setup: withSource(source("claude").replace(/\n/g, "\r\n")), steps: [publish()] },

  // Remove
  { name: "removes source, copies and index line", steps: [write(rule, `${NATIVE},codex`), remove("--plan"), remove(), remove()] },
  { name: "remove deletes AGENTS.md once emptied", steps: [write(rule, "codex"), remove()] },
  { name: "remove refuses an absent rule", steps: [project("--remove", "01-standards/1-absent")] },
  { name: "remove finds no rule for an unsafe identity", steps: [project("--remove", "../x")] },
  { name: "remove finds no rule for an identity with an empty part", steps: [project("--remove", "01-standards//1-naming")] },
  { name: "remove finds no rule for an identity with a dot part", steps: [project("--remove", "./1-naming")] },
  { name: "remove finds no rule for an identity with a backslash", steps: [project("--remove", "01-standards\\1-naming")] },
  { name: "remove conflicts on an edited copy", steps: [write(rule, NATIVE), { args: ["--project", "$PROJECT", ...REMOVE, "--plan"], after: { [CLAUDE]: "edited\n" } }, remove(), remove("--force")] },
  { name: "remove keeps the config entry and ignores config selection", steps: [write(rule, "opencode"), remove()] },
  { name: "remove refuses a config selection", steps: [write(rule, "kilo"), remove("--kilo-config", ".kilo/kilo.jsonc")] },
  { name: "remove keeps other rules in the index", steps: [write(rule, "codex"), write({ ...rule, slug: "1-other", paths: [], body: "# Other\n" }, "codex"), remove()] },
  { name: "removing a rule deletes its legacy copies", setup: legacyCopies(), steps: [remove()] },

  // Legacy paths
  { name: "publishing moves copies from their legacy paths", setup: legacyCopies(), steps: [publish("--plan"), publish(), publish()] },
  { name: "an edited legacy copy is a conflict", setup: { ...withSource(source("copilot")), [LEGACY_COPILOT]: "# Mine\n" }, steps: [publish("--plan"), publish(), publish("--force")] },
  { name: "a signed legacy path copy is moved silently", setup: { ...withSource(source("antigravity")), [LEGACY_AGY]: legacyOutput("# Naming\n", LEGACY_AGY) }, steps: [publish()] },
  { name: "a legacy path of another rule is untouched", setup: { ...withSource(source("copilot")), ".github/instructions/01-other.instructions.md": "x\n" }, steps: [publish()] },
  { name: "antigravity over 24000 bytes refuses", steps: [write({ ...rule, body: `# X\n${"x".repeat(24000)}` }, "antigravity")] },
  { name: "antigravity at the byte limit passes", steps: [write({ ...rule, paths: [], description: "N", body: `# X\n${"x".repeat(24000 - 56 - 5)}` }, "antigravity")] },

  // AGENTS.md index
  { name: "codex index is created, updated, then removed beside user text", setup: { "AGENTS.md": "User text\nmore\n" }, steps: [write(rule, "codex"), { ...write({ ...rule, slug: "1-other", paths: [], body: "# Other\n" }, "codex"), after: { "AGENTS.md": `User text\nmore\n\n${indexBlock(`- \`src/**/*.ts\`, \`test/**/*.ts\`: [Naming](${SRC})`)}Suffix\n` } }, remove(), project("--remove", "01-standards/1-other")] },
  { name: "index sits after user text without a newline", setup: { "AGENTS.md": "User" }, steps: [write(rule, "codex")] },
  { name: "index sits after user text with a blank line", setup: { "AGENTS.md": "User\n\n" }, steps: [write(rule, "codex")] },
  { name: "index removal trims one blank line before the block", setup: { "AGENTS.md": `User\n\n${indexBlock(NAMING_LINE)}` }, steps: [project("--tools", "claude", "--publish"), write({ ...rule, paths: [] }, "claude")] },
  { name: "index removal keeps text after the block", setup: { "AGENTS.md": `User\n\n${indexBlock(NAMING_LINE)}Tail\n`, ...withSource(source("codex")) }, steps: [remove()] },
  { name: "index block with no trailing newline", setup: { "AGENTS.md": `User\n\n${START}\nold\n${END}`, ...withSource(source("codex")) }, steps: [publish()] },
  { name: "index lines sort by path and use fenced-code-safe titles", steps: [write({ ...rule, slug: "1-b", body: "# Real B\n\n```\n# Fake\n```\n" }, "codex"), write({ ...rule, slug: "1-d", paths: [], body: "# \n\n```\n# Fake\n```\n" }, "codex"), write({ ...rule, slug: "1-a", paths: [], body: "# A\n\nNo title above.\n" }, "codex"), write({ ...rule, category: "00-architecture", slug: "0-c", paths: [], body: "# C   \n" }, "kimi")] },
  { name: "index falls back to the slug without a title line", setup: withSource(`---\ndescription: "Naming"\ntargets: [codex]\n---\n\nText only\n`), steps: [publish()] },
  { name: "an old index line of an opencode-only rule is dropped on publish", setup: { ...withSource(source("opencode")), "AGENTS.md": `User\n\n${indexBlock(NAMING_LINE)}` }, steps: [publish()] },
  { name: "an index with only its block is deleted when emptied", setup: { ...withSource(source("claude")), "AGENTS.md": indexBlock(NAMING_LINE) }, steps: [publish()] },
  { name: "an index without a block is left alone for a copy host", setup: { "AGENTS.md": "User\n" }, steps: [write(rule, "claude")] },
  { name: "an untrusted block blocks only the codex index", setup: { "AGENTS.md": `${START}\nhand edit\n${START}\n` }, steps: [write(rule, "claude"), write(rule, "codex"), write(rule, "codex", "--force")] },
  { name: "an unclosed start mark is no block and leaves the file alone", setup: { "AGENTS.md": "<!-- aidd_rules:start\nUser\n" }, steps: [write(rule, "claude"), write(rule, "codex"), remove()] },
  { name: "an unclosed block is untrusted", setup: { "AGENTS.md": `${START}\nhand edit\n` }, steps: [write(rule, "codex")] },
  { name: "an end mark before the start mark is untrusted", setup: { "AGENTS.md": `${END}\n${START}\n` }, steps: [write(rule, "kimi")] },
  { name: "a block mark inside text with a bad suffix is a legacy block that fails its signature", setup: { "AGENTS.md": `<!-- aidd_rules:start nope -->\nx\n${END}\n` }, steps: [write(rule, "codex")] },
  { name: "a legacy signed block is converted to the index", setup: { ...codexSource, "AGENTS.md": `User\n\n${signedBlock(1)}Tail\n` }, steps: [publish()] },
  { name: "a legacy signed block without a separator is converted", setup: { ...codexSource, "AGENTS.md": `User\n${signedBlock(0)}Tail\n` }, steps: [publish()] },
  { name: "a legacy signed block is dropped when the rule leaves the index", setup: { ...withSource(source("claude")), "AGENTS.md": `User\n\n${signedBlock(1)}Tail\n` }, steps: [publish()] },
  { name: "a legacy signed block at the file start is dropped", setup: { ...withSource(source("claude")), "AGENTS.md": signedBlock(0) }, steps: [publish()] },
  { name: "a legacy block with a separator at the file start is untrusted", setup: { ...codexSource, "AGENTS.md": signedBlock(1) }, steps: [publish(), publish("--force")] },
  { name: "an edited legacy block is untrusted", setup: { ...codexSource, "AGENTS.md": signedBlock(0).replace("Naming", "Edited") }, steps: [publish(), publish("--force")] },
  { name: "an untrusted legacy block is ignored when no host indexes", setup: { ...withSource(source("claude")), "AGENTS.md": signedBlock(0).replace("Naming", "Edited") }, steps: [publish()] },
  { name: "a legacy block whose hash is not hex is untrusted", setup: { ...codexSource, "AGENTS.md": `<!-- aidd_rules:start sha256=zz separator=0 -->\nx\n${END}\n` }, steps: [publish()] },

  // Configs
  { name: "kilo creates its config under .kilo and stays idempotent", steps: [write(rule, "kilo"), write({ ...rule, slug: "1-other", paths: [] }, "kilo"), write(rule, "kilo")] },
  { name: "opencode creates opencode.json", steps: [write(rule, "opencode")] },
  { name: "opencode appends its entry to an existing config", setup: { "opencode.json": '{"$schema":"x"}\n' }, steps: [write(rule, "opencode")] },
  { name: "kilo appends its entry to a config under .kilo", setup: { ".kilo/kilo.json": '{"$schema":"x"}\n' }, steps: [write(rule, "kilo")] },
  { name: "kilo uses kilo.json at the root", setup: { "kilo.json": "{}" }, steps: [write(rule, "kilo")] },
  { name: "an entry already in a commented config leaves it byte identical", setup: { "opencode.jsonc": '// c\n{"instructions": [".opencode/rules/**/*.md"]}\n' }, steps: [write(rule, "opencode")] },
  { name: "a glob appearing only in a comment does not count", setup: { "opencode.jsonc": '// "opencode" should use ".opencode/rules/**/*.md"\n{}\n' }, steps: [write(rule, "opencode")] },
  { name: "several opencode configs without the entry refuse", setup: { "opencode.json": "{}\n", "opencode.jsonc": "{}\n" }, steps: [write(rule, "opencode"), write(rule, "opencode", "--opencode-config", "opencode.jsonc"), write(rule, "opencode", "--opencode-config", "opencode.json")] },
  { name: "several configs where one has the entry need no selection", setup: { "opencode.json": "{}\n", "opencode.jsonc": '{"instructions": [".opencode/rules/**/*.md"]}\n' }, steps: [write(rule, "opencode"), write(rule, "opencode", "--opencode-config", "opencode.jsonc"), write(rule, "opencode", "--opencode-config", "opencode.json")] },
  {
    name: "a kilo config can be selected without touching the others",
    setup: { "kilo.jsonc": "// global\n{}\n", ".kilo/kilo.jsonc": '{\n  "instructions": []\n}\n', "kilo.json": "{}\n", ".kilo/kilo.json": "{}\n" },
    steps: [write(rule, "kilo"), write(rule, "kilo", "--kilo-config", ".kilo/kilo.jsonc"), write(rule, "kilo", "--kilo-config", "kilo.jsonc"), write(rule, "kilo")],
  },
  { name: "a config selection must name an existing config", setup: { "kilo.jsonc": "{}\n" }, steps: [write(rule, "kilo", "--kilo-config", "../kilo.jsonc"), write(rule, "kilo", "--kilo-config", ".kilo/kilo.jsonc"), write(rule, "kilo", "--kilo-config", "other.json")] },
  { name: "a config selection needs a rule for its host", steps: [write(rule, "claude", "--kilo-config", ".kilo/kilo.jsonc"), write(rule, "claude", "--opencode-config", "opencode.json")] },
  { name: "a config selection with nothing to create refuses", steps: [write(rule, "kilo", "--kilo-config", ".kilo/kilo.jsonc")] },
  { name: "a selected config that already holds the entry is accepted", setup: { "kilo.jsonc": '{"instructions": [".kilo/rules/**/*.md"]}\n' }, steps: [write(rule, "kilo", "--kilo-config", "kilo.jsonc")] },
  { name: "retains comments, trailing commas, duplicates and crlf", setup: { "kilo.jsonc": kiloCrlf }, steps: [write(rule, "kilo"), write(rule, "kilo")] },
  { name: "adds an array separator before a comment on the last instruction", setup: { "kilo.jsonc": '{\n  "instructions": [\n    "first.md" // keep comment\n  ]\n}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds into an empty instructions array on one line", setup: { "kilo.jsonc": '{"instructions": []}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds into a one-line array with entries", setup: { "kilo.jsonc": '{"instructions": ["a.md"]}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds into a one-line array with a trailing comma", setup: { "kilo.jsonc": '{"instructions": ["a.md",]}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds into a one-line array with trailing space", setup: { "kilo.jsonc": '{"instructions": ["a.md" ]}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds into a multi-line empty array", setup: { "kilo.jsonc": '{\n  "instructions": [\n  ]\n}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds into a tab-indented empty array", setup: { "kilo.jsonc": '{\n\t"instructions": [\n\t]\n}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds into a multi-line array after a trailing comma", setup: { "kilo.jsonc": '{\n  "instructions": [\n    "a.md",\n  ]\n}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds an instructions field to an empty object", setup: { "kilo.jsonc": "{}\n" }, steps: [write(rule, "kilo")] },
  { name: "adds an instructions field to a multi-line object", setup: { "kilo.jsonc": '{\n  "theme": "dark"\n}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds an instructions field to a multi-line object with crlf", setup: { "kilo.jsonc": '{\r\n  "theme": "dark"\r\n}\r\n' }, steps: [write(rule, "kilo")] },
  { name: "adds an instructions field to an object with a trailing comma", setup: { "kilo.jsonc": '// local settings\n{"theme": "dark",}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds an instructions field to a one-line object", setup: { "kilo.jsonc": '{"theme": "dark"}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds an instructions field to a one-line object with trailing space", setup: { "kilo.jsonc": '{"theme": "dark" }\n' }, steps: [write(rule, "kilo")] },
  { name: "adds an instructions field after an entry that shares its line", setup: { "kilo.jsonc": '{\n  "a": 1, "b": 2\n}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds an instructions field to an object whose closing brace is indented by tabs", setup: { "kilo.jsonc": '{\n\t"a": 1\n\t}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds an instructions field to an object closed on the entry line", setup: { "kilo.jsonc": '{\n  "a": 1 }\n' }, steps: [write(rule, "kilo")] },
  { name: "adds an instructions field to an object with a comment before the brace", setup: { "kilo.jsonc": '{\n  "a": 1 // c\n}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds an instruction to an array with a comment after the last entry on one line", setup: { "kilo.jsonc": '{"instructions": ["a.md" /* c */]}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds an instruction to an array with non-space entry line start", setup: { "kilo.jsonc": '{\n  "instructions": ["a.md",\n  "b.md"\n  ]\n}\n' }, steps: [write(rule, "kilo")] },
  { name: "adds an instruction without a final newline", setup: { "kilo.jsonc": '{\n  "instructions": [\n    "a.md"\n  ]\n}' }, steps: [write(rule, "kilo")] },
  { name: "malformed JSONC refuses", setup: { "kilo.jsonc": '// a decoy ".kilo/rules/**/*.md"\n{"instructions": [ }\n' }, steps: [write(rule, "kilo")] },
  { name: "a config that is not an object refuses", setup: { "opencode.json": "[]\n" }, steps: [write(rule, "opencode")] },
  { name: "an empty config refuses", setup: { "opencode.json": "" }, steps: [write(rule, "opencode")] },
  { name: "an instructions value that is not an array refuses", setup: { "opencode.json": '{"instructions":"x"}\n' }, steps: [write(rule, "opencode")] },
  { name: "an instructions array with a non-string refuses", setup: { "opencode.json": '{"instructions":["a", 1]}\n' }, steps: [write(rule, "opencode")] },
  { name: "two instructions fields refuse", setup: { "opencode.json": '{"instructions":[],"instructions":[]}\n' }, steps: [write(rule, "opencode")] },
  { name: "a config is read even when its host is not targeted", setup: { "kilo.jsonc": "{ nope" }, steps: [write(rule, "claude")] },
  { name: "a joint rule gets one copy and one config entry per host", steps: [write(rule, "opencode,kilo"), publish()] },
  { name: "republishing adds the Kilo glob to the selected Kilo config", steps: [write(rule, "opencode,kilo"), { args: ["--project", "$PROJECT", "--publish", "--kilo-config", ".kilo/kilo.jsonc"], after: { ".kilo/kilo.jsonc": '// local settings\n{"theme": "dark",}\n', "kilo.jsonc": "{}\n" } }, publish("--kilo-config", ".kilo/kilo.jsonc"), publish()] },
  { name: "adding opencode to a kilo rule keeps the kilo copy", steps: [write(rule, "kilo"), write(rule, "opencode")] },
  { name: "a publish plan restores each removed host config entry", steps: [write(rule, "opencode"), publish("--plan"), { args: ["--project", "$PROJECT", "--plan", "--publish"], after: { "opencode.json": "{}\n" } }, publish("--plan")] },

  // Symlinks and unsafe paths
  { name: "a symlinked directory refuses without escape", setup: { outside: { dir: true }, ".claude/rules": { symlink: "../outside" } }, steps: [write(rule, "claude")] },
  { name: "a symlinked rule source refuses", setup: { "aidd_docs/rules/01-standards": { symlink: "../../elsewhere" }, elsewhere: { dir: true } }, steps: [write(rule, "claude")] },
  { name: "a symlinked rule source directory on publish refuses", setup: { "aidd_docs/rules": { symlink: "../elsewhere" }, elsewhere: { dir: true } }, steps: [publish()] },
  { name: "a symlinked source file refuses", setup: { "aidd_docs/rules/01-standards/1-naming.md": { symlink: "../../../elsewhere.md" }, "elsewhere.md": source("claude") }, steps: [publish()] },
  { name: "a symlinked config refuses", setup: { "real.json": "{}\n", "opencode.json": { symlink: "real.json" } }, steps: [write(rule, "opencode")] },
  { name: "a symlinked AGENTS.md refuses", setup: { "real.md": "x\n", "AGENTS.md": { symlink: "real.md" } }, steps: [write(rule, "codex")] },

  // Filesystem
  { name: "a file where a directory is expected blocks before any write", setup: { ".cursor": "a file\n" }, steps: [write(rule, NATIVE)] },
  { name: "a file where a source directory is expected", setup: { aidd_docs: "a file\n" }, steps: [write(rule, "claude"), publish()] },
  { name: "a file in place of a deeper copy folder", setup: { ".claude/rules": "a file\n" }, steps: [write(rule, "claude")] },
  { name: "a directory where a copy file is expected exits 3", setup: { [CLAUDE]: { dir: true } }, steps: [write(rule, "claude")] },
  { name: "unwritable folder blocks everything before any write", setup: { ".cursor": { dir: true, mode: 0o555 } }, steps: [write(rule, NATIVE)] },
  { name: "every blocked path is reported", setup: { ".cursor": { dir: true, mode: 0o555 }, ".agents": { dir: true, mode: 0o555 } }, steps: [write(rule, NATIVE)] },
  { name: "a read-only config refuses before any write", setup: { ".kilo/kilo.jsonc": { content: "{}\n", mode: 0o444 } }, steps: [write(rule, "kilo")] },
  { name: "a copy it cannot read exits 3", setup: { [CLAUDE]: { content: "x\n", mode: 0o000 } }, steps: [write(rule, "claude", "--plan")] },
  { name: "a source it cannot read exits 3", setup: { [SRC]: { content: source("claude"), mode: 0o000 } }, steps: [publish()] },
  { name: "a rule folder it cannot list exits 3", setup: { "aidd_docs/rules/01-standards": { dir: true, mode: 0o000 } }, steps: [publish()] },
  { name: "an unwritable parent blocks a delete", setup: { ...withSource(source("claude")), [CLAUDE]: { content: rule.body, mode: 0o644 }, ".claude/rules/01-standards": { dir: true, mode: 0o555 } }, steps: [remove()] },
];

// A project whose files all use CRLF line endings, as a Windows checkout leaves them.
function crlfProject() {
  const agents = `User text\n\n${indexBlock(`- \`src/**/*.ts\`, \`test/**/*.ts\`: [Naming](${SRC})`)}`;
  const files = {
    [SRC]: scopedSource("claude, codex, kilo"),
    [CLAUDE]: `---\npaths:\n  - "src/**/*.ts"\n  - "test/**/*.ts"\n---\n${rule.body}`,
    [KILO]: `Applies to files matching \`src/**/*.ts\`, \`test/**/*.ts\`.\n\n${rule.body}`,
    "AGENTS.md": agents,
    ".kilo/kilo.jsonc": '{\n  "instructions": [".kilo/rules/**/*.md"]\n}\n',
  };
  return Object.fromEntries(Object.entries(files).map(([name, text]) => [name, text.replace(/\n/g, "\r\n")]));
}

// Four copies at the paths earlier releases used, with the rule's source.
function legacyCopies() {
  const copy = (text) => text;
  return {
    [SRC]: source("copilot, antigravity, opencode, kilo", `paths:\n  - "src/**/*.ts"\n  - "test/**/*.ts"\n`),
    [LEGACY_COPILOT]: copy(`---\napplyTo: "src/**/*.ts,test/**/*.ts"\n---\n${rule.body}`),
    [LEGACY_AGY]: copy(`---\ndescription: "Naming"\ntrigger: glob\nglobs: "src/**/*.ts,test/**/*.ts"\n---\n${rule.body}`),
    [LEGACY_KILO]: copy(`Applies to files matching \`src/**/*.ts\`, \`test/**/*.ts\`.\n\n${rule.body}`),
    [LEGACY_OPENCODE]: copy(`Applies to files matching \`src/**/*.ts\`, \`test/**/*.ts\`.\n\n${rule.body}`),
    "opencode.json": '{"instructions": [".opencode/rules/**/*.md"]}\n',
    ".kilo/kilo.jsonc": '{"instructions": [".kilo/rules/**/*.md"]}\n',
  };
}
