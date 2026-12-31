const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { describe, it, beforeEach, afterEach } = require("node:test");
const { UI, PATHS, HOOKS, LIB, ENGINE, engine, makeTmp, removeTmp, lines, validate, writeProject, edit, editTokens, propose } = require("../fixtures/aidd-ui/project.js");

// The entries are scripts a user's machine runs, so each is driven as a subprocess with its
// argument or its hook payload on stdin, which is what ships.
const { problemsOf, findingOf } = require(ENGINE);
const { formatFindings } = require(path.join(LIB, "common-rules.cjs"));
const { load } = require(path.join(LIB, "project.cjs"));
const { HEADER } = require(path.join(LIB, "css.cjs"));

const { BRAND, BUTTON, DIALOG, SEARCH, HOME, TOKENS, STYLESHEET, RESOLVER, BUTTON_RENDER: RENDER } = PATHS;

// The fixture's tokens as CSS: the base in :root, then the one theme system.md names after the base.
const FIXTURE_STYLESHEET = [
  HEADER,
  "",
  ":root {",
  "  --color-brand-primary: #336699;",
  "  --color-text-default: var(--color-brand-primary);",
  "  --color-action-default: var(--color-brand-primary);",
  "  --space-md: 1rem;",
  "  --border-thin: 0.0625rem;",
  "  --motion-fast: 150ms;",
  "  --font-body: Inter, sans-serif;",
  "  --font-weight-bold: 700;",
  "}",
  "",
  ':root[data-theme="dark"] {',
  "  --color-brand-primary: #6699cc;",
  "}",
  "",
  "@media (min-width: 64rem) {",
  "  :root {",
  "    --space-md: 1.5rem;",
  "  }",
  "}",
  "",
].join("\n");

/** One mutation from each family: records, tokens, code, as the formatter prints each. */
const FAILURES = [
  `${BRAND} R14 => add a "## Users" section`,
  `${TOKENS} T4 "space.md" => set the unit to px or rem`,
  `${DIALOG} C1 "package:@radix-ui/react-dialog#Root" => add @<version> to the link`,
];
const [BRAND_FAILURE, TOKENS_FAILURE] = FAILURES;

let tmp;
let sid;
let sessionCount = 0;

// The contract's state folder: one per user where the system has users, the temp dir being per user elsewhere.
const HOOKS_FOLDER = typeof process.getuid === "function" ? `aidd-hooks-${process.getuid()}` : "aidd-hooks";
/** The folder aidd-ui keeps its turn marks in, under the temp dir `base`. */
const stateFolder = (base = os.tmpdir()) => path.join(base, HOOKS_FOLDER, "aidd-ui");
/** The turn mark of session `id`. */
const markPath = (id, base) => path.join(stateFolder(base), id);
const DAY_MS = 24 * 60 * 60 * 1000;
/** The baseline's errors and code files, without the statuses it also keeps. */
const errorBaseline = (base) => JSON.parse(fs.readFileSync(`${markPath(sid, base)}.base`, "utf8")).filter(([key]) => JSON.parse(key).length !== 2);

beforeEach(() => {
  tmp = fs.realpathSync(makeTmp("aidd-ui-validate-")); // the real path: the engine is found relative to it
  writeProject(tmp);
  propose(tmp, BUTTON); // the entries' cases edit the button and its render, which a validation would hold
  sid = `t${process.pid}-${sessionCount++}`;
});

afterEach(() => {
  removeTmp(tmp);
  fs.rmSync(markPath(sid), { force: true });
  fs.rmSync(`${markPath(sid)}.base`, { force: true });
});

function breakOnePerFamily() {
  edit(tmp, BRAND, "## Users\n\nAnalysts.\n\n", "");
  editTokens(tmp, (tree) => (tree.space.md.$value = { value: 1, unit: "em" }));
  edit(tmp, DIALOG, "package:@radix-ui/react-dialog#Root@1", "package:@radix-ui/react-dialog#Root");
}

/** The `tokens` command, with the stylesheet it writes: null when it writes none. */
function generate(root) {
  const run = spawnSync(process.execPath, [ENGINE, "tokens", root], { encoding: "utf8" });
  const file = path.join(root, STYLESHEET);
  return { code: run.status, out: lines(run.stdout), err: run.stderr, css: fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null };
}

/** The hook run on `input`; `temp` points it at another temp dir, so a test can plant files there. */
function hook(input, temp = null, extra = {}) {
  const env = { ...(temp ? { ...process.env, TMPDIR: temp, TMP: temp, TEMP: temp } : process.env), ...extra };
  const run = spawnSync(process.execPath, [path.join(HOOKS, "design-errors.cjs")], { input, encoding: "utf8", env });
  return { code: run.status, out: run.stdout, err: run.stderr };
}

// The plugin tree ships Claude Code's host adapter, so these payloads are Claude Code's. Every
// other host reaches the hook through its own adapter, tested where the adapters live.
/** A Write of the file as it now stands, the whole of it being the write's. */
/** A Write of `filePath` as it stands; given `originalFile`, the file it replaced, as Claude Code says it. */
const postToolUse = (filePath, originalFile) => {
  const content = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
  const response = originalFile === undefined ? {} : { type: "update", originalFile };
  return JSON.stringify({ hook_event_name: "PostToolUse", cwd: tmp, session_id: sid, tool_name: "Write", tool_input: { file_path: filePath, content }, tool_response: response });
};
/** An Edit replacing `from` with `to` in `file`, made on disk as the tool makes it. */
const editTool = (file, from, to) => {
  edit(tmp, file, from, to);
  return JSON.stringify({ hook_event_name: "PostToolUse", cwd: tmp, session_id: sid, tool_name: "Edit", tool_input: { file_path: path.join(tmp, file), old_string: from, new_string: to }, tool_response: {} });
};
const shell = (command) => JSON.stringify({ hook_event_name: "PostToolUse", cwd: tmp, session_id: sid, tool_name: "Bash", tool_input: { command }, tool_response: {} });
const marked = () => fs.existsSync(markPath(sid));
const sessionStart = () => JSON.stringify({ hook_event_name: "SessionStart", cwd: tmp, source: "startup" });
/** Starts the session: the hook notes the errors the project holds now, which no turn then answers for. */
const begin = () => hook(JSON.stringify({ hook_event_name: "SessionStart", cwd: tmp, session_id: sid, source: "startup" }));
const stop = (active = false, reply) => JSON.stringify({ hook_event_name: "Stop", cwd: tmp, session_id: sid, stop_hook_active: active, ...(reply === undefined ? {} : { last_assistant_message: reply }) });
const silent = { code: 0, out: "", err: "" };
/** The one text every host gets: the count line, then the lines. */
const counted = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;
const text = (errors, warnings, lines) => [`aidd-ui: ${counted(errors, "error")}, ${counted(warnings, "warning")}`, ...lines].join("\n");
/** The text of `lines` that are all errors. */
const errorsText = (lines) => text(lines.length, 0, lines);
// Claude Code reads additionalContext under hookSpecificOutput, and a block's reason at Stop.
const finish = (report) => ({ code: 0, out: `${JSON.stringify({ decision: "block", reason: report })}\n`, err: "" });
/** What the person alone is shown at a turn end that goes on ending. */
const shown = (lines) => ({ code: 0, out: `${JSON.stringify({ systemMessage: lines.join("\n") })}\n`, err: "" });
/** A render holding `errors` colour literals and `warnings` hairlines, one line each, from line 28. */
const rendered = () => fs.readFileSync(path.join(tmp, RENDER), "utf8");
const littering = (errors, warnings) => edit(tmp, RENDER, "</body>", `${'<p style="color: #000000">x</p>\n'.repeat(errors)}${'<p style="border-width: 1px">x</p>\n'.repeat(warnings)}</body>`);
const literal = (line) => `${RENDER}:${line} V4 "#000000" => replace it with a token`;
const range = (from, count) => Array.from({ length: count }, (_, index) => from + index);

// The plugin's own declaration: every host builds its hooks from this file, so a missing event
// here means no install runs that check.
describe("aidd-ui hooks declaration", () => {
  const declared = JSON.parse(fs.readFileSync(path.join(HOOKS, "hooks.json"), "utf8")).hooks;

  // The tools the host adapters read, under each host's own name: a hook fired for another would read nothing.
  it("fires after the tools the host adapter reads, a shell command among them since the engine writes through one", () => {
    assert.deepEqual(declared.PostToolUse.map((group) => group.matcher), ["Write|Edit|Delete|Bash|Shell|bash|PowerShell"]);
  });

  it("bounds every hook to the contract's 5 seconds", () => {
    const timeouts = Object.values(declared).flatMap((groups) => groups.flatMap((group) => group.hooks.map((hook) => hook.timeout)));
    assert.deepEqual([...new Set(timeouts)], [5]);
  });

  it("runs the design-errors hook at every moment it handles: session start, after a write, turn end", () => {
    for (const event of ["SessionStart", "PostToolUse", "Stop"]) {
      const commands = declared[event].flatMap((group) => group.hooks.map((hook) => hook.command));
      assert.deepEqual(commands, [`node "\${CLAUDE_PLUGIN_ROOT}/hooks/design-errors.cjs"`]);
    }
  });
});

describe("aidd-ui validator entries", () => {
  it("prints VALID for the valid project", () => {
    assert.deepEqual(validate(tmp), { code: 0, out: ["VALID"], err: "" });
  });

  describe("E8 warnings", () => {
    const ORPHAN = "src/ui/Orphan.tsx C3 warning no record links it and no ignore covers it => link it from a record's code, or list it in ignore";
    const orphan = () => fs.writeFileSync(path.join(tmp, "src/ui/Orphan.tsx"), "export function Orphan() {}\n");

    it("prints a warning and exits 0, since only errors fail the check", () => {
      orphan();
      assert.deepEqual(validate(tmp), { code: 0, out: text(0, 1, [ORPHAN]).split("\n"), err: "" });
    });

    it("says nothing at session start about warnings alone", () => {
      orphan();
      assert.deepEqual(hook(sessionStart()), silent);
    });

    it("never blocks the end of a turn on warnings", () => {
      orphan();
      hook(postToolUse(path.join(tmp, "src/ui/Orphan.tsx")));
      assert.deepEqual(hook(stop()), silent);
    });

    it("takes a colour literal the debt records as a warning: it fails no check and blocks no turn", () => {
      fs.appendFileSync(path.join(tmp, "src/ui/Button.tsx"), 'const style = "color: #ff0000";\n');
      fs.writeFileSync(path.join(tmp, UI, "code-debt.json"), `${JSON.stringify({ "src/ui/Button.tsx": { "#ff0000": 1 } })}\n`);
      assert.deepEqual(validate(tmp), { code: 0, out: text(0, 1, ['src/ui/Button.tsx:4 C4 warning colour literal "#ff0000", use a token (existing debt) => replace it with a token']).split("\n"), err: "" });
      hook(postToolUse(path.join(tmp, BRAND)));
      assert.deepEqual(hook(stop()), silent);
    });

    it("warns on a hairline width a render keeps literal, and fails on a wider one", () => {
      edit(tmp, `${UI}/components/button.html`, "</body>", '<p style="border-width: 1px; inset-block-start: 3px">x</p>\n</body>');
      assert.deepEqual(validate(tmp), {
        code: 1,
        out: [
          "aidd-ui: 1 error, 1 warning",
          `${UI}/components/button.html:28 V6 "3px" => replace it with a token`,
          `${UI}/components/button.html:28 V6 warning literal "1px", only tokens carry values => replace it with a token`,
        ],
        err: "",
      });
    });
  });

  describe("E17 validate narrowed to the folders a run writes", () => {
    const only = (scope) => {
      const run = engine("validate", "--only", scope, tmp);
      return { code: run.status, out: lines(run.stdout), err: run.stderr };
    };
    beforeEach(() => {
      fs.appendFileSync(path.join(tmp, "src/ui/Button.tsx"), 'const style = "color: #ff0000";\n');
      fs.rmSync(path.join(tmp, UI, "components/button.html"));
    });

    it("prints the problems in its folders, counts the others as left to others, and fails on its own errors", () => {
      assert.deepEqual(only("components"), {
        code: 1,
        out: [
          "aidd-ui: 1 error, 0 warnings",
          `${UI}/components/button.md V1 "button.html" => write the render beside it`,
          "aidd-ui: 1 problem outside components, left to others",
        ],
        err: "",
      });
    });

    it("takes . as the whole design system, leaving the code's errors to others", () => {
      assert.deepEqual(only("."), {
        code: 1,
        out: ["aidd-ui: 1 error, 0 warnings", `${UI}/components/button.md V1 "button.html" => write the render beside it`, "aidd-ui: 1 problem outside ., left to others"],
        err: "",
      });
    });

    it("passes when every error is outside its folders", () => {
      assert.deepEqual(only("screens,drafts"), { code: 0, out: ["VALID", "aidd-ui: 2 problems outside screens, drafts, left to others"], err: "" });
    });
  });

  describe("E17 validate narrowed to the tokens", () => {
    const TOKENS_SCOPE = "system.md,tokens.json,themes";
    const recolour = () => editTokens(tmp, (tokens) => Object.assign(tokens.color.brand.primary.$value, { components: [0.2, 0.2, 0.2], hex: "#333333" }));

    it("names each validated record a token change reached and nothing raised", () => {
      recolour();
      const run = engine("validate", "--only", TOKENS_SCOPE, tmp);
      assert.equal(run.status, 1);
      assert.match(run.stdout, /screens\/home\.md H8 => raise its version with bump/);
    });

    it("leaves them to others in a scope without the tokens", () => {
      recolour();
      assert.equal(engine("validate", "--only", "journeys", tmp).status, 0);
    });
  });

  describe("E9 commands", () => {
    it("names the commands and exits 2 on one it does not know", () => {
      const run = spawnSync(process.execPath, [ENGINE, "valdate", tmp], { encoding: "utf8" });
      assert.deepEqual({ code: run.status, out: run.stdout, err: run.stderr }, { code: 2, out: "", err: "usage: node aidd-ui.cjs help [<command>]\nvalidate: Check the design system and print its problems.\ntokens: Write the stylesheet from the tokens.\nimpact: List what a token or element reaches.\nextract: Write the tokens from the code the system names.\nbump: Raise the versions a change reaches, or start a history.\npublish: Publish the system, or validate records.\nkeep: Make one variant of a set the design system's own.\nreview: Write a review from the showcase's copy.\nlook: Capture pages at a phone and a desktop width, to look at.\ncompare: Draw the design of each captured state, to compare with the app.\nhandoff: Write a task's ui.md from its validated screens.\nshowcase: Write a static page for each record, to look at and review.\nhelp: Print a command's usage, effects, output and exit codes.\n" });
    });
  });

  describe("E10 tokens command", () => {
    it("writes tokens.css, prints its path, and leaves a design system that validates", () => {
      fs.rmSync(path.join(tmp, STYLESHEET));
      const written = generate(tmp);
      assert.deepEqual({ code: written.code, out: written.out, err: written.err }, { code: 0, out: [STYLESHEET], err: "" });
      assert.equal(written.css, FIXTURE_STYLESHEET);
      assert.deepEqual(validate(tmp), { code: 0, out: ["VALID"], err: "" });
    });

    it("writes the same bytes on a second run", () => {
      const first = generate(tmp).css;
      assert.equal(generate(tmp).css, first);
    });

    it("regenerates a stylesheet the tokens left behind, then names the code's token file the change left behind", () => {
      propose(tmp, DIALOG, SEARCH, HOME);
      edit(tmp, TOKENS, '"value": 1,', '"value": 2,');
      assert.equal(validate(tmp).code, 1);
      generate(tmp);
      assert.deepEqual(validate(tmp).out, ["aidd-ui: 1 error, 0 warnings", `src/ui/tokens.css:3 C10 "--space-md" => set it to 2rem, the design system's value`]);
      edit(tmp, "src/ui/tokens.css", "--space-md: 1rem", "--space-md: 2rem");
      assert.deepEqual(validate(tmp), { code: 0, out: ["VALID"], err: "" });
    });

    describe("the resolver", () => {
      const resolverOf = () => JSON.parse(fs.readFileSync(path.join(tmp, RESOLVER), "utf8"));
      // The fixture's own resolver is what system.md and its context files imply: the engine must give it back.
      const held = () => {
        const resolver = resolverOf();
        fs.rmSync(path.join(tmp, RESOLVER));
        return resolver;
      };

      it("writes the resolver system.md and the context files imply, before the stylesheet", () => {
        const expected = held();
        fs.rmSync(path.join(tmp, STYLESHEET));
        assert.deepEqual(generate(tmp).out, [STYLESHEET]);
        assert.deepEqual(resolverOf(), expected);
        assert.deepEqual(validate(tmp), { code: 0, out: ["VALID"], err: "" });
      });

      it("takes a breakpoint's media query from the Query column of system.md", () => {
        held();
        edit(tmp, `${UI}/system.md`, "(min-width: 64rem)", "(min-width: 80rem)");
        assert.equal(generate(tmp).code, 0);
        assert.equal(resolverOf().modifiers.breakpoint.$extensions["dev.ai-driven.media"].desktop, "(min-width: 80rem)");
        assert.ok(fs.readFileSync(path.join(tmp, STYLESHEET), "utf8").includes("@media (min-width: 80rem) {"));
      });

      it("rewrites a resolver that no longer matches the context files", () => {
        fs.rmSync(path.join(tmp, UI, "themes/dark.json"));
        fs.writeFileSync(path.join(tmp, UI, "breakpoints/desktop.json"), "{}\n");
        generate(tmp);
        assert.deepEqual(resolverOf().modifiers.theme.contexts, { light: [], dark: [] });
      });

      it("writes a platform modifier only once a platform other than the first has a file", () => {
        edit(tmp, `${UI}/system.md`, "platforms: [web]", "platforms: [web, mobile]");
        edit(tmp, `${UI}/system.md`, "code-roots: [src/ui]", "code-roots: [web=src/ui, mobile=src/mobile]");
        edit(tmp, `${UI}/components/dialog.md`, "code: package", "code: web=package");
        generate(tmp);
        assert.equal(resolverOf().modifiers.platform, undefined);
        fs.mkdirSync(path.join(tmp, UI, "platforms"));
        fs.writeFileSync(path.join(tmp, UI, "platforms/mobile.json"), JSON.stringify({ border: { thin: { $value: { value: 0.125, unit: "rem" } } } }));
        generate(tmp);
        assert.deepEqual(resolverOf().modifiers.platform, { default: "web", contexts: { web: [], mobile: [{ $ref: "platforms/mobile.json" }] } });
        assert.deepEqual(resolverOf().resolutionOrder.map((step) => step.$ref), ["#/sets/base", "#/modifiers/theme", "#/modifiers/platform", "#/modifiers/breakpoint"]);
      });

      it("writes none while one theme and no context file ask for none", () => {
        held();
        edit(tmp, `${UI}/system.md`, "themes: [light, dark]", "themes: [light]");
        fs.rmSync(path.join(tmp, UI, "themes"), { recursive: true });
        fs.rmSync(path.join(tmp, UI, "breakpoints"), { recursive: true });
        assert.equal(generate(tmp).code, 0);
        assert.equal(fs.existsSync(path.join(tmp, RESOLVER)), false);
      });

      it("names a breakpoint file whose row has no query, and leaves the fix to system.md", () => {
        edit(tmp, `${UI}/system.md`, "| desktop | (min-width: 64rem) |", "| desktop | |");
        assert.deepEqual(generate(tmp).out, ["aidd-ui: 1 error, 0 warnings", `${RESOLVER} T6 "desktop" => give it a Query in system.md, then run node <engine> tokens`]);
      });
    });

    it("writes nothing, names the error and exits 1 while the tokens have one", () => {
      fs.rmSync(path.join(tmp, STYLESHEET));
      editTokens(tmp, (tree) => (tree.space.md.$value = { value: 1, unit: "em" }));
      assert.deepEqual(generate(tmp), { code: 1, out: ["aidd-ui: 1 error, 0 warnings", TOKENS_FAILURE], err: "", css: null });
    });

    it("writes nothing, names the token and exits 1 for a composite without raw CSS", () => {
      fs.rmSync(path.join(tmp, STYLESHEET));
      editTokens(tmp, (tree) => (tree.elevation = { low: { $type: "shadow", $value: { color: "#000000" } } }));
      assert.deepEqual(generate(tmp), {
        code: 1,
        out: ["aidd-ui: 1 error, 0 warnings", `${TOKENS} T10 "elevation.low" => give it a dev.ai-driven.css value`],
        err: "",
        css: null,
      });
    });

    it("refuses without aidd_docs/ui/ and writes nothing", () => {
      fs.rmSync(path.join(tmp, UI), { recursive: true });
      assert.deepEqual(generate(tmp), { code: 2, out: [], err: "aidd-ui: no aidd_docs/ui folder at this root. Run from the project root, after writing a record.\n", css: null });
    });
  });

  describe("E1 no design system", () => {
    it("refuses without aidd_docs/ui/", () => {
      fs.rmSync(path.join(tmp, UI), { recursive: true });
      assert.deepEqual(validate(tmp), { code: 2, out: [], err: "aidd-ui: no aidd_docs/ui folder at this root. Run from the project root, after writing a record.\n" });
    });
  });

  describe("E2 every check runs", () => {
    it("prints one line per broken rule, from each family, and exits 1", () => {
      breakOnePerFamily();
      assert.deepEqual(validate(tmp), { code: 1, out: ["aidd-ui: 3 errors, 0 warnings", ...FAILURES], err: "" });
    });

    it("prints one line, never an avalanche, for a design system written in another format", () => {
      breakOnePerFamily();
      edit(tmp, `${UI}/system.md`, "format: 1", "format: 2");
      assert.deepEqual(validate(tmp), { code: 1, out: ["aidd-ui: 1 error, 0 warnings", `${UI}/system.md U3 "2" => rewrite the design system for format 1`], err: "" });
    });

    it("names a check that throws and still runs the others", () => {
      breakOnePerFamily();
      const broken = { check: () => { throw new Error("boom"); } };
      const found = problemsOf(load(tmp), { broken, records: require(path.join(LIB, "records.cjs")) });
      assert.equal(formatFindings("aidd-ui", { errors: found.map(findingOf) }), text(2, 0, [`${UI} U2 "broken" => fix the input the error names, then run node <engine> validate`, BRAND_FAILURE]));
    });
  });

  // After a write the hook only notes what the turn changed: Stop asks for the errors on those lines.
  describe("E3 PostToolUse", () => {
    it("tells nothing after a write, whatever errors it left", () => {
      begin();
      breakOnePerFamily();
      for (const written of [BRAND, TOKENS, RENDER]) assert.deepEqual(hook(postToolUse(path.join(tmp, written))), silent);
    });
  });

  describe("E7 Stop", () => {
    it("holds the turn once on the errors on the lines its writes changed", () => {
      begin();
      const before = rendered();
      littering(1, 0);
      hook(postToolUse(path.join(tmp, RENDER), before));
      assert.deepEqual(hook(stop()), finish(errorsText([literal(28)])));
    });

    it("still holds the turn when the baseline cannot be written", () => {
      begin();
      const before = rendered();
      littering(1, 0);
      hook(postToolUse(path.join(tmp, RENDER), before));
      fs.rmSync(`${markPath(sid)}.base`, { force: true });
      fs.mkdirSync(`${markPath(sid)}.base`);
      try {
        assert.deepEqual(hook(stop()), finish(errorsText([literal(28)])));
      } finally {
        fs.rmSync(`${markPath(sid)}.base`, { recursive: true, force: true });
      }
    });

    it("holds with every error of the changed lines, none cut, and no warning", () => {
      begin();
      const before = rendered();
      littering(12, 3);
      hook(postToolUse(path.join(tmp, RENDER), before));
      assert.deepEqual(hook(stop()), finish(errorsText(range(28, 12).map(literal))));
    });

    it("never holds on an error with no line, which no line proves the turn's: the check holds it", () => {
      begin();
      breakOnePerFamily();
      hook(postToolUse(path.join(tmp, BRAND)));
      assert.deepEqual(hook(stop()), silent);
    });

    it("holds nothing for a shell command, which proves no line", () => {
      begin();
      breakOnePerFamily();
      assert.deepEqual(hook(shell(`node ${ENGINE} tokens ${tmp}`)), silent);
      assert.deepEqual(hook(shell(`node ${ENGINE} tokens ${tmp}`)), silent);
      assert.deepEqual(hook(stop()), silent);
    });

    it("holds a Write only on the lines it changed from the file it replaced", () => {
      littering(2, 0);
      begin();
      const before = rendered();
      littering(1, 0);
      hook(postToolUse(path.join(tmp, RENDER), before));
      assert.deepEqual(hook(stop()), finish(errorsText([literal(30)])));
    });

    it("holds an edit that put an error inside a line, its strings being fragments of that line", () => {
      edit(tmp, RENDER, "</body>", "<p>partial</p>\n</body>");
      begin();
      hook(editTool(RENDER, "<p>partial", '<p style="color: #111111">partial'));
      assert.deepEqual(hook(stop()), finish(errorsText([`${RENDER}:28 V4 "#111111" => replace it with a token`])));
    });

    it("holds a whole-file write that does not say what it replaced only past the errors the baseline counts", () => {
      littering(2, 0);
      begin();
      littering(1, 0);
      hook(postToolUse(path.join(tmp, RENDER)));
      assert.deepEqual(hook(stop()), finish(errorsText([literal(30)])));
    });

    it("holds nothing for such a write without a baseline, nothing proving its lines new", () => {
      littering(1, 0);
      hook(postToolUse(path.join(tmp, RENDER)));
      assert.deepEqual(hook(stop()), silent);
    });

    it("holds nothing for a line the turn changed and changed back", () => {
      littering(1, 0);
      const line = '<p style="color: #000000">x</p>';
      hook(editTool(RENDER, line, "<p>x</p>"));
      hook(editTool(RENDER, "<p>x</p>", line));
      assert.deepEqual(hook(stop()), silent);
    });

    it("asks once: the turn end it held takes the errors it asked for into the baseline", () => {
      begin();
      const before = rendered();
      littering(1, 0);
      hook(postToolUse(path.join(tmp, RENDER), before));
      assert.deepEqual(hook(stop()), finish(errorsText([literal(28)])));
      hook(postToolUse(path.join(tmp, RENDER), before));
      assert.deepEqual(hook(stop()), silent);
    });

    it("lets the turn end on the repeated Stop, the one it asked for", () => {
      begin();
      littering(1, 0);
      hook(postToolUse(path.join(tmp, RENDER)));
      hook(stop());
      assert.deepEqual(hook(stop(true)), silent);
    });

    it("ends the forced turn even when that turn writes an error again", () => {
      begin();
      littering(1, 0);
      hook(postToolUse(path.join(tmp, RENDER)));
      hook(stop());
      littering(1, 0);
      hook(postToolUse(path.join(tmp, RENDER)));
      assert.deepEqual(hook(stop(true)), silent);
    });

    it("never writes through a link planted at the mark's path", () => {
      const target = path.join(tmp, "victim.txt");
      fs.writeFileSync(target, "keep");
      fs.mkdirSync(stateFolder(), { recursive: true, mode: 0o700 });
      fs.symlinkSync(target, markPath(sid));
      hook(postToolUse(path.join(tmp, BRAND)));
      assert.equal(fs.readFileSync(target, "utf8"), "keep");
    });

    it("keeps the mark in <tmpdir>/aidd-hooks-<uid>/aidd-ui/<session>, the turn's net changed lines in it", () => {
      const temp = path.join(tmp, "temp");
      fs.mkdirSync(temp);
      hook(editTool(BRAND, "Analysts.", "Analysts and buyers."), temp);
      assert.deepEqual(JSON.parse(fs.readFileSync(markPath(sid, temp), "utf8")), [
        [`+${JSON.stringify([BRAND, "Analysts and buyers."])}`, 1],
        [`+${JSON.stringify([BRAND, "Analysts."])}`, -1],
      ]);
    });

    it("keeps the baseline beside the mark, the errors the session started with counted by file, rule and excerpt", () => {
      const temp = path.join(tmp, "temp");
      fs.mkdirSync(temp);
      littering(2, 0);
      hook(JSON.stringify({ hook_event_name: "SessionStart", cwd: tmp, session_id: sid, source: "startup" }), temp);
      assert.deepEqual(errorBaseline(temp), [[JSON.stringify([RENDER, "V4", "#000000"]), 2]]);
    });

    it("reads no code file at the session's start: a code file joins the baseline at the end of the first turn that writes it", () => {
      const temp = path.join(tmp, "temp");
      fs.mkdirSync(temp);
      fs.appendFileSync(path.join(tmp, "src/ui/Button.tsx"), 'const style = "color: #ff0000";\n');
      hook(JSON.stringify({ hook_event_name: "SessionStart", cwd: tmp, session_id: sid, source: "startup" }), temp);
      assert.deepEqual(errorBaseline(temp), []);
      hook(postToolUse(path.join(tmp, "src/ui/Button.tsx")), temp);
      hook(stop(), temp);
      assert.deepEqual(errorBaseline(temp), [[JSON.stringify(["src/ui/Button.tsx", "C4", "#ff0000"]), 1], [JSON.stringify(["src/ui/Button.tsx"]), 1]]);
    });

    it("keeps its folders to their owner, the mark to its owner alone", { skip: process.platform === "win32" }, () => {
      const temp = path.join(tmp, "temp");
      fs.mkdirSync(temp);
      hook(postToolUse(path.join(tmp, BRAND)), temp);
      const mode = (file) => fs.statSync(file).mode & 0o777;
      assert.deepEqual([mode(path.dirname(stateFolder(temp))), mode(stateFolder(temp)), mode(markPath(sid, temp))], [0o700, 0o700, 0o600]);
    });

    it("marks a shell command that may have written any file, with no changed line", () => {
      const temp = path.join(tmp, "temp");
      fs.mkdirSync(temp);
      hook(shell(`node ${ENGINE} tokens ${tmp}`), temp);
      assert.equal(fs.readFileSync(markPath(sid, temp), "utf8"), "[]");
    });

    it("reads a mark it cannot parse as one with no changed line", () => {
      begin();
      littering(1, 0);
      fs.writeFileSync(markPath(sid), "unknown\n", { mode: 0o600 });
      assert.deepEqual(hook(stop()), silent);
    });

    for (const level of ["the hooks folder", "the plugin's folder"]) {
      it(`leaves no mark through a link planted as ${level}`, () => {
        breakOnePerFamily();
        const temp = path.join(tmp, "temp");
        const elsewhere = path.join(tmp, "elsewhere");
        fs.mkdirSync(elsewhere, { recursive: true });
        const planted = level === "the hooks folder" ? path.dirname(stateFolder(temp)) : stateFolder(temp);
        fs.mkdirSync(path.dirname(planted), { recursive: true, mode: 0o700 });
        fs.symlinkSync(elsewhere, planted, "junction");
        hook(postToolUse(path.join(tmp, BRAND)), temp);
        assert.deepEqual(fs.readdirSync(elsewhere), []);
      });
    }

    it("leaves no mark in a hooks folder others can write to", { skip: process.platform === "win32" }, () => {
      const temp = path.join(tmp, "temp");
      fs.mkdirSync(path.dirname(stateFolder(temp)), { recursive: true });
      fs.chmodSync(path.dirname(stateFolder(temp)), 0o777);
      hook(postToolUse(path.join(tmp, BRAND)), temp);
      assert.equal(fs.existsSync(markPath(sid, temp)), false);
    });

    it("leaves no mark in a hooks folder that is not a folder", { skip: process.platform === "win32" }, () => {
      const temp = path.join(tmp, "temp");
      fs.mkdirSync(temp);
      fs.writeFileSync(path.dirname(stateFolder(temp)), "keep", { mode: 0o700 });
      hook(postToolUse(path.join(tmp, BRAND)), temp);
      assert.equal(fs.readFileSync(path.dirname(stateFolder(temp)), "utf8"), "keep");
    });

    it("leaves no mark in a hooks folder this user does not own", { skip: process.platform === "win32" }, () => {
      const temp = path.join(tmp, "temp");
      fs.mkdirSync(temp);
      const preload = path.join(tmp, "other-user.cjs");
      fs.writeFileSync(preload, "const real = process.getuid;\nprocess.getuid = () => real.call(process) + 1;\n");
      hook(postToolUse(path.join(tmp, BRAND)), temp, { NODE_OPTIONS: `--require ${preload}` });
      const written = fs.readdirSync(temp, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
      assert.deepEqual(written, []);
    });

    it("consumes the turn mark: a later Stop without a new write is silent", () => {
      littering(1, 0);
      hook(editTool(RENDER, "</body>", '<p style="color: #111111">x</p>\n</body>'));
      hook(stop());
      assert.deepEqual(hook(stop()), silent);
    });

    it("stays silent at Stop when no UI file was written this turn", () => {
      breakOnePerFamily();
      assert.deepEqual(hook(stop()), silent);
    });

    it("stays silent at Stop when the write landed elsewhere", () => {
      breakOnePerFamily();
      hook(postToolUse(path.join(tmp, "README.md")));
      assert.deepEqual(hook(stop()), silent);
    });

    it("stays silent at Stop once the problems are fixed", () => {
      begin();
      littering(1, 0);
      hook(postToolUse(path.join(tmp, RENDER)));
      writeProject(tmp);
      assert.deepEqual(hook(stop()), silent);
    });

    it("stays silent without a session id, since it cannot tell a turn apart", () => {
      breakOnePerFamily();
      hook(JSON.stringify({ hook_event_name: "PostToolUse", cwd: tmp, tool_name: "Write", tool_input: { file_path: path.join(tmp, BRAND) }, tool_response: {} }));
      assert.deepEqual(hook(JSON.stringify({ hook_event_name: "Stop", cwd: tmp })), silent);
    });
  });

  // Stop is the one answer that keeps the person waiting: it names what the turn produced, never
  // an error the project held before the turn began.
  // How a reply is worded is a judgment: the skills say it, a hook never checks it.
  describe("E14 Stop never reads the reply", () => {
    it("ends a turn that wrote a design file whatever its reply shows", () => {
      begin();
      hook(editTool(BUTTON, "Any action a person starts; never for navigation.", "Any action a person starts, never for navigation."));
      assert.deepEqual(hook(stop(false, "Le fond passe en #0a0a0a et le chrono à 240 px, comme le disent les tokens.")), silent);
    });
  });

  // A verdict is the person's: it answers a proposal, so it comes in a later turn than the proposal.
  describe("E15 Stop tells the person of an element validated with no turn that proposed it", () => {
    const unasked = (file) => `aidd-ui: ${file} is validated, and no turn before this one proposed it: check it is your verdict`;

    it("tells the person of an element the turn created already validated, and lets the turn end", () => {
      const brand = fs.readFileSync(path.join(tmp, BRAND), "utf8").replace("status: proposed", "status: validated");
      fs.rmSync(path.join(tmp, BRAND));
      begin();
      fs.writeFileSync(path.join(tmp, BRAND), brand);
      hook(postToolUse(path.join(tmp, BRAND)));
      assert.deepEqual(hook(stop()), shown([unasked(BRAND)]));
    });

    it("says the same of an element published, and asks no raise of a sealed version", () => {
      const button = fs.readFileSync(path.join(tmp, BUTTON), "utf8").replace("status: proposed", "status: validated");
      fs.rmSync(path.join(tmp, BUTTON));
      begin();
      fs.writeFileSync(path.join(tmp, BUTTON), button);
      hook(postToolUse(path.join(tmp, BUTTON)));
      assert.deepEqual(hook(stop()), shown([unasked(BUTTON)]));
    });

    it("says it of an element an unseen shell write created already validated", () => {
      const brand = fs.readFileSync(path.join(tmp, BRAND), "utf8").replace("status: proposed", "status: validated");
      fs.rmSync(path.join(tmp, BRAND));
      begin();
      fs.writeFileSync(path.join(tmp, BRAND), brand);
      assert.deepEqual(hook(stop()), shown([unasked(BRAND)]));
    });

    it("says it of an element validated in a session that began with no design system", () => {
      const brand = fs.readFileSync(path.join(tmp, BRAND), "utf8").replace("status: proposed", "status: validated");
      fs.rmSync(path.join(tmp, UI), { recursive: true });
      begin();
      fs.mkdirSync(path.join(tmp, UI), { recursive: true });
      fs.writeFileSync(path.join(tmp, BRAND), brand);
      assert.deepEqual(hook(stop()), shown([unasked(BRAND)]));
    });

    it("keeps the baseline when the session resumes, so a turn cut short is still answered for", () => {
      const brand = fs.readFileSync(path.join(tmp, BRAND), "utf8").replace("status: proposed", "status: validated");
      fs.rmSync(path.join(tmp, BRAND));
      begin();
      fs.writeFileSync(path.join(tmp, BRAND), brand);
      hook(JSON.stringify({ hook_event_name: "SessionStart", cwd: tmp, session_id: sid, source: "resume" }));
      assert.deepEqual(hook(stop()), shown([unasked(BRAND)]));
    });

    it("takes an element an unseen shell write proposed as proposed at the next turn", () => {
      const brand = fs.readFileSync(path.join(tmp, BRAND), "utf8");
      fs.rmSync(path.join(tmp, BRAND));
      begin();
      fs.writeFileSync(path.join(tmp, BRAND), brand);
      assert.deepEqual(hook(stop()), silent);
      hook(editTool(BRAND, "status: proposed", "status: validated"));
      assert.deepEqual(hook(stop()), silent);
    });

    it("lets a turn validate an element proposed when it began", () => {
      begin();
      hook(editTool(BUTTON, "status: proposed", "status: validated"));
      assert.deepEqual(hook(stop()), silent);
    });

    it("says nothing from a baseline that holds no status, as one an older version left", () => {
      begin();
      fs.writeFileSync(`${markPath(sid)}.base`, JSON.stringify(errorBaseline()), { mode: 0o600 });
      const button = fs.readFileSync(path.join(tmp, BUTTON), "utf8").replace("status: proposed", "status: validated");
      fs.writeFileSync(path.join(tmp, BUTTON), button);
      assert.deepEqual(hook(stop()), silent);
    });

    it("holds the turn on its errors and shows the person the element validated beside them", () => {
      const brand = fs.readFileSync(path.join(tmp, BRAND), "utf8").replace("status: proposed", "status: validated");
      fs.rmSync(path.join(tmp, BRAND));
      begin();
      fs.writeFileSync(path.join(tmp, BRAND), brand);
      littering(1, 0);
      hook(postToolUse(path.join(tmp, RENDER)));
      assert.deepEqual(hook(stop()), { code: 0, out: `${JSON.stringify({ decision: "block", reason: errorsText([literal(28)]), systemMessage: unasked(BRAND) })}\n`, err: "" });
    });

    it("holds nothing without a baseline, which alone says what was proposed before the turn", () => {
      const button = fs.readFileSync(path.join(tmp, BUTTON), "utf8").replace("status: proposed", "status: validated");
      fs.rmSync(path.join(tmp, BUTTON));
      fs.writeFileSync(path.join(tmp, BUTTON), button);
      hook(postToolUse(path.join(tmp, BUTTON)));
      assert.deepEqual(hook(stop()), silent);
    });
  });

  describe("E16 Stop tells the person of a review that judges what no turn proposed", () => {
    const REVIEW = `${UI}/reviews/button-review.md`;
    const review = "---\nid: button-review\nkind: review\nstatus: validated\nversion: 1\nscope: components\nscreens: [button]\n---\n\n# Button review\n\n## Verdicts\n\n| Screen | State | Version | Verdict | Comment |\n| --- | --- | --- | --- | --- |\n| button | default | 1 | ok | |\n";
    const judged = `aidd-ui: ${REVIEW} judges button, and no turn before this one proposed button: check it is your verdict`;
    const writeReview = () => {
      fs.mkdirSync(path.join(tmp, UI, "reviews"), { recursive: true });
      fs.writeFileSync(path.join(tmp, REVIEW), review);
    };

    it("tells the person once of a review of an element the same turn created", () => {
      const button = fs.readFileSync(path.join(tmp, BUTTON), "utf8");
      fs.rmSync(path.join(tmp, BUTTON));
      begin();
      fs.writeFileSync(path.join(tmp, BUTTON), button);
      writeReview();
      assert.deepEqual(hook(stop()), shown([judged]));
      assert.deepEqual(hook(stop()), silent);
    });

    it("says it too when the hook saw the review written, and once for an element judged in two states", () => {
      const button = fs.readFileSync(path.join(tmp, BUTTON), "utf8");
      fs.rmSync(path.join(tmp, BUTTON));
      begin();
      fs.writeFileSync(path.join(tmp, BUTTON), button);
      fs.mkdirSync(path.join(tmp, UI, "reviews"), { recursive: true });
      const row = review.split("\n").filter((line) => line.startsWith("| button "))[0];
      fs.writeFileSync(path.join(tmp, REVIEW), `${review.trimEnd()}\n${row.replace(/\| button \| \w+ \|/u, "| button | hover |")}\n`);
      hook(postToolUse(path.join(tmp, REVIEW)));
      assert.deepEqual(hook(stop()), shown([judged]));
    });

    it("says nothing of a review that names an element no record holds", () => {
      begin();
      fs.mkdirSync(path.join(tmp, UI, "reviews"), { recursive: true });
      fs.writeFileSync(path.join(tmp, REVIEW), review.replaceAll("button", "nowhere").replace("nowhere-review", "button-review"));
      assert.deepEqual(hook(stop()), silent);
    });

    it("lets a turn review an element proposed when it began", () => {
      begin();
      writeReview();
      assert.deepEqual(hook(stop()), silent);
    });

    it("leaves a review that stood when the turn began, whatever it judges", () => {
      const button = fs.readFileSync(path.join(tmp, BUTTON), "utf8");
      fs.rmSync(path.join(tmp, BUTTON));
      writeReview();
      begin();
      fs.writeFileSync(path.join(tmp, BUTTON), button);
      assert.deepEqual(hook(stop()), silent);
    });
  });

  describe("E13 Stop never holds the turn on a standing error", () => {
    for (const command of [`node ${ENGINE} validate ${tmp}`, `node ${ENGINE} impact button --root ${tmp}`, `node ${ENGINE} publish button --root ${tmp}`]) {
      it(`does not mark the turn when the engine only reads: ${command.replace(tmp, "<root>").replace(ENGINE, "aidd-ui.cjs")}`, () => {
        breakOnePerFamily();
        assert.deepEqual(hook(shell(command)), silent);
        assert.deepEqual(hook(stop()), silent);
      });
    }

    it("keeps the standing errors of a code file a turn did not write out of the next turn that writes it", () => {
      fs.appendFileSync(path.join(tmp, "src/ui/Button.tsx"), 'const style = "color: #ff0000";\n');
      begin();
      hook(editTool(BUTTON, "Any action a person starts; never for navigation.", "Any action a person starts, never for navigation."));
      assert.deepEqual(hook(stop()), silent);
      hook(postToolUse(path.join(tmp, "src/ui/Button.tsx")));
      assert.deepEqual(hook(stop()), silent);
    });

    it("notes every code file's standing errors at the first Stop of a session that started without a baseline", () => {
      fs.appendFileSync(path.join(tmp, "src/ui/Button.tsx"), 'const style = "color: #ff0000";\n');
      hook(editTool(BUTTON, "Any action a person starts; never for navigation.", "Any action a person starts, never for navigation."));
      assert.deepEqual(hook(stop()), silent);
      hook(postToolUse(path.join(tmp, "src/ui/Button.tsx")));
      assert.deepEqual(hook(stop()), silent);
    });

    it("holds no turn on a code file's standing errors when a whole-file write the session never read says nothing of what it replaced", () => {
      fs.appendFileSync(path.join(tmp, "src/ui/Button.tsx"), 'const style = "color: #ff0000";\n');
      begin();
      hook(postToolUse(path.join(tmp, "src/ui/Button.tsx")));
      assert.deepEqual(hook(stop()), silent);
    });

    it("ends the turn when an edit added a clean line to a file already holding errors", () => {
      littering(2, 0);
      hook(editTool(RENDER, "</body>", "<p>x</p>\n</body>"));
      assert.deepEqual(hook(stop()), silent);
    });

    it("ends the turn when a written record reaches a render already holding errors", () => {
      littering(2, 0);
      hook(editTool(BUTTON, "Any action a person starts; never for navigation.", "Any action a person starts, never for navigation."));
      assert.deepEqual(hook(stop()), silent);
    });

    it("still holds the turn on the error an edit added beside the standing ones", () => {
      littering(2, 0);
      hook(editTool(RENDER, "</body>", '<p style="color: #111111">x</p>\n</body>'));
      assert.deepEqual(hook(stop()), finish(errorsText([`${RENDER}:30 V4 "#111111" => replace it with a token`])));
    });
  });

  // Every host reaches the hook through hooks/lib/host.cjs, which the build swaps per tool. A stub
  // stands in for it here: it hands the hook the neutral event it reads on stdin, and prints what
  // the hook's verdict as it is worded, so these cases hold whatever host the event came from.
  describe("E12 the host's neutral event", () => {
    const STUB = [
      'const fs = require("node:fs");',
      "const print = (output) => process.stdout.write(JSON.stringify(output));",
      "module.exports = {",
      "  readEvent() {",
      "    try {",
      '      return JSON.parse(fs.readFileSync(0, "utf8"));',
      "    } catch {",
      "      return undefined;",
      "    }",
      "  },",
      "  run(hook, messages) {",
      "    const event = module.exports.readEvent();",
      "    const verdict = event === undefined ? undefined : hook(event);",
      "    if (verdict?.kind !== \"continue\") return;",
      "    const loaded = messages();",
      "    const text = verdict.text.map(({ case: name, values = {} }) => loaded[name].replace(/\\{(\\w+)\\}/gu, (whole, key) => (key in values ? values[key] : whole))).join(\"\\n\");",
      "    print({ continueTurn: text });",
      "  },",
      '  hooksFolder: require("./adapter.cjs").hooksFolder,',
      "};",
      "",
    ].join("\n");
    let hooks;
    beforeEach(() => {
      hooks = makeTmp("aidd-ui-hooks-");
      fs.cpSync(HOOKS, hooks, { recursive: true });
      fs.copyFileSync(path.join(hooks, "lib", "host.cjs"), path.join(hooks, "lib", "adapter.cjs"));
      fs.writeFileSync(path.join(hooks, "lib", "host.cjs"), STUB);
    });
    afterEach(() => removeTmp(hooks));

    const neutral = (event, fields = {}) => {
      const input = JSON.stringify({ host: "stub", event, files: [], stopActive: false, sessionId: sid, cwd: tmp, raw: {}, ...fields });
      const run = spawnSync(process.execPath, [path.join(hooks, "design-errors.cjs")], { input, encoding: "utf8" });
      return { code: run.status, out: run.stdout, err: run.stderr };
    };
    const write = (files, fields = {}) => neutral("PostToolUse", { files: files.map((file) => ({ path: path.join(tmp, file) })), ...fields });
    const continues = (report) => ({ code: 0, out: JSON.stringify({ continueTurn: report }), err: "" });

    it("marks the turn for a file the event lists beside one elsewhere", () => {
      breakOnePerFamily();
      assert.deepEqual(write(["README.md", BRAND]), silent);
      assert.equal(marked(), true);
    });

    it("stays silent and leaves no mark when every listed file is elsewhere", () => {
      breakOnePerFamily();
      assert.deepEqual(write(["README.md"]), silent);
      assert.equal(marked(), false);
    });

    // A patch that deletes a file lists it like one it writes; nothing on disk says what cited it.
    it("continues the turn once at Stop on the errors of the lines a write added, through continueTurn", () => {
      littering(1, 0);
      neutral("PostToolUse", { files: [{ path: path.join(tmp, RENDER), written: '<p style="color: #000000">x</p>', replaced: "" }] });
      assert.deepEqual(neutral("Stop"), continues(errorsText([literal(28)])));
      assert.deepEqual(neutral("Stop"), silent);
    });

    it("marks the turn for a command that runs the engine, which names no file, and holds no turn for it", () => {
      neutral("SessionStart");
      breakOnePerFamily();
      assert.deepEqual(neutral("PostToolUse", { command: `node ${ENGINE} tokens` }), silent);
      assert.equal(marked(), true);
      assert.deepEqual(neutral("Stop"), silent);
    });

    it("does not mark the turn for a command that only reads", () => {
      breakOnePerFamily();
      assert.deepEqual(neutral("PostToolUse", { command: `cat ${BRAND}` }), silent);
      assert.equal(marked(), false);
    });

    it("lets the turn end at a Stop the host already continued, and consumes the mark", () => {
      breakOnePerFamily();
      write([BRAND]);
      assert.deepEqual(neutral("Stop", { stopActive: true }), silent);
      assert.equal(marked(), false);
    });

    it("leaves no mark for a Stop without a session id", () => {
      breakOnePerFamily();
      assert.deepEqual(write([BRAND], { sessionId: null }), silent);
      assert.deepEqual(neutral("Stop", { sessionId: null }), silent);
    });

    it("reads the project in the event's folder, not the one the hook runs in", () => {
      breakOnePerFamily();
      const elsewhere = makeTmp("aidd-ui-elsewhere-");
      try {
        const input = JSON.stringify({ host: "stub", event: "PostToolUse", files: [{ path: path.join(tmp, BRAND) }], stopActive: false, sessionId: sid, cwd: elsewhere, raw: {} });
        const run = spawnSync(process.execPath, [path.join(hooks, "design-errors.cjs")], { input, encoding: "utf8", cwd: tmp });
        assert.deepEqual({ code: run.status, out: run.stdout, err: run.stderr }, silent);
      } finally {
        removeTmp(elsewhere);
      }
    });

    it("prints nothing at session start", () => {
      breakOnePerFamily();
      assert.deepEqual(neutral("SessionStart"), silent);
    });

    it("prints nothing when the host reads no event", () => {
      breakOnePerFamily();
      const run = spawnSync(process.execPath, [path.join(hooks, "design-errors.cjs")], { input: "", encoding: "utf8" });
      assert.deepEqual({ code: run.status, out: run.stdout, err: run.stderr }, silent);
    });
  });

  describe("E11 engine commands", () => {
    const ENGINE_COMMANDS = [
      ["runs the engine", `node ${ENGINE} tokens ${tmp}`],
      ["runs the engine installed flat", "node .claude/hooks/aidd-ui/aidd-ui.cjs bump --task aidd_docs/tasks/x --change y color.brand.primary"],
      ["extracts the tokens", `node ${ENGINE} extract --force --root ${tmp}`],
      ["publishes the system", `node ${ENGINE} publish --breaking --root ${tmp}`],
      ["keeps a variant", `node ${ENGINE} keep brand b --root ${tmp}`],
      ["writes after a read", `node ${ENGINE} validate ${tmp} && node ${ENGINE} tokens ${tmp}`],
      ["names aidd_docs/ui/ and writes", "sed -i s/a/b/ aidd_docs/ui/brand.md"],
    ];
    for (const [name, command] of ENGINE_COMMANDS) {
      it(`marks the turn when a shell command ${name}, holding no turn for it`, () => {
        begin();
        breakOnePerFamily();
        assert.deepEqual(hook(shell(command)), silent);
        assert.equal(marked(), true);
        assert.deepEqual(hook(stop()), silent);
      });
    }

    const WRITES = [
      "echo x > aidd_docs/ui/brand.md",
      "echo x >> aidd_docs/ui/brand.md",
      "echo x | tee aidd_docs/ui/brand.md",
      "sed -i s/a/b/ aidd_docs/ui/brand.md",
      "mv a.md aidd_docs/ui/brand.md",
      "cp a.md aidd_docs/ui/brand.md",
      "rm aidd_docs/ui/brand.md",
      "touch aidd_docs/ui/brand.md",
      "mkdir aidd_docs/ui/components",
      "patch aidd_docs/ui/brand.md fix.diff",
      "apply_patch aidd_docs/ui/brand.md",
      "git apply aidd_docs/ui/fix.diff",
      "git checkout -- aidd_docs/ui/brand.md",
      "git restore aidd_docs/ui/brand.md",
    ];
    for (const command of WRITES) {
      it(`marks the turn when a command names aidd_docs/ui/ and writes: ${command}`, () => {
        breakOnePerFamily();
        assert.deepEqual(hook(shell(command)), silent);
        assert.equal(marked(), true);
      });
    }

    const READS = [
      "cat aidd_docs/ui/brand.md",
      "sed -n '1,40p' aidd_docs/ui/brand.md",
      "grep -rn color aidd_docs/ui/ 2>/dev/null",
      "ls aidd_docs/ui/components",
      "head -5 aidd_docs/ui/brand.md 2>&1",
      'grep -n "=>" aidd_docs/ui/brand.md',
      "git rm --cached aidd_docs/ui/brand.md",
      "git reset aidd_docs/ui/brand.md",
      "node .claude/hooks/aidd-ui/aidd-ui.cjs showcase",
    ];
    for (const command of READS) {
      it(`does not mark the turn when a command only reads aidd_docs/ui/: ${command}`, () => {
        breakOnePerFamily();
        assert.deepEqual(hook(shell(command)), silent);
        assert.equal(marked(), false);
        assert.deepEqual(hook(stop()), silent);
      });
    }

    it("does nothing for any other shell command: no mark, no output at Stop", () => {
      breakOnePerFamily();
      assert.deepEqual(hook(shell("git status && ls src")), silent);
      assert.equal(marked(), false);
      assert.deepEqual(hook(stop()), silent);
    });
  });

  describe("E4 SessionStart", () => {
    it("prints nothing, even over standing errors: they are no finding of this session", () => {
      breakOnePerFamily();
      assert.deepEqual(hook(sessionStart()), silent);
    });

    it("sweeps the marks older than a day and keeps the fresh ones", () => {
      const temp = path.join(tmp, "temp");
      fs.mkdirSync(stateFolder(temp), { recursive: true, mode: 0o700 });
      const [old, fresh] = [markPath("old", temp), markPath("fresh", temp)];
      fs.writeFileSync(old, "unknown\n", { mode: 0o600 });
      fs.writeFileSync(fresh, "unknown\n", { mode: 0o600 });
      const past = new Date(Date.now() - DAY_MS - 60_000);
      fs.utimesSync(old, past, past);
      assert.deepEqual(hook(sessionStart(), temp), silent);
      assert.deepEqual(fs.readdirSync(stateFolder(temp)), ["fresh"]);
    });

    it("sweeps an old link as a link, never what it points to", { skip: process.platform === "win32" }, () => {
      const temp = path.join(tmp, "temp");
      fs.mkdirSync(stateFolder(temp), { recursive: true, mode: 0o700 });
      const target = path.join(tmp, "victim.txt");
      fs.writeFileSync(target, "keep");
      fs.symlinkSync(target, markPath("planted", temp));
      const past = new Date(Date.now() - DAY_MS - 60_000);
      fs.lutimesSync(markPath("planted", temp), past, past);
      hook(sessionStart(), temp);
      assert.deepEqual([fs.readdirSync(stateFolder(temp)), fs.readFileSync(target, "utf8")], [[], "keep"]);
    });

    it("stays silent without aidd_docs/ui/", () => {
      fs.rmSync(path.join(tmp, UI), { recursive: true });
      assert.deepEqual(hook(sessionStart()), silent);
    });
  });

  describe("E5 anything else is silent", () => {
    it("ignores a PostToolUse payload without tool_input.file_path, as a host without matcher sends", () => {
      breakOnePerFamily();
      assert.deepEqual(hook(JSON.stringify({ hook_event_name: "PostToolUse", cwd: tmp, tool_input: {} })), silent);
    });

    for (const [name, input] of [["empty", ""], ["non-JSON", "not json"]]) {
      it(`ignores ${name} stdin`, () => {
        assert.deepEqual(hook(input), silent);
      });
    }
  });

  describe("E6 unreadable files", { skip: process.platform === "win32" }, () => {
    const DANGLING = `${UI}/dangling.md`;
    const UNREADABLE = `${DANGLING} U1 => make it readable, or remove it`;

    it("names an unreadable record and checks the rest", () => {
      fs.symlinkSync(path.join(tmp, "nowhere.md"), path.join(tmp, DANGLING));
      assert.deepEqual(validate(tmp), { code: 1, out: text(1, 0, [UNREADABLE]).split("\n"), err: "" });
    });

    it("names an unreadable file under a code root", () => {
      fs.symlinkSync(path.join(tmp, "src/ui"), path.join(tmp, "src/ui/Folder.css"));
      assert.deepEqual(validate(tmp), {
        code: 1,
        out: text(1, 1, ["src/ui/Folder.css U1 => make it readable, or remove it", "src/ui/Folder.css C3 warning no record links it and no ignore covers it => link it from a record's code, or list it in ignore"]).split("\n"),
        err: "",
      });
    });

    it("names an unreadable file of a techno with no reader once, not binary for want of a read", () => {
      fs.symlinkSync(path.join(tmp, "src/ui"), path.join(tmp, "src/ui/Folder.swift"));
      assert.deepEqual(validate(tmp), {
        code: 1,
        out: text(1, 1, ["src/ui/Folder.swift U1 => make it readable, or remove it", "src/ui/Folder.swift C3 warning no record links it and no ignore covers it => link it from a record's code, or list it in ignore"]).split("\n"),
        err: "",
      });
    });

    it("names an unreadable folder of the design system instead of crashing", { skip: process.getuid?.() === 0 }, () => {
      const folder = path.join(tmp, UI, "journeys");
      fs.chmodSync(folder, 0o000);
      try {
        assert.deepEqual(validate(tmp), { code: 1, out: text(1, 0, [`${UI}/journeys U1 => make it readable, or remove it`]).split("\n"), err: "" });
      } finally {
        fs.chmodSync(folder, 0o755);
      }
    });
  });
});

// Every host reaches the engine through its own adapter, so each is dropped in as the plugin's
// lib/host.cjs and fed that host's recorded payload shape (fixtures/hook-payloads), with the same
// colour literal added to a design-system project's code.
describe("aidd-ui on every host adapter", () => {
  const RUNTIME = path.resolve(__dirname, "../../../cli/assets/hooks-runtime");
  const PAYLOADS = path.resolve(__dirname, "../fixtures/hook-payloads");
  const FILE = "src/ui/Button.tsx";
  const LITERAL = 'const style = "color: #ff0000";';
  const FINDING = `${FILE}:4 C4 `;
  const sample = (name, pick = () => true) => JSON.parse(fs.readFileSync(path.join(PAYLOADS, `${name}.json`), "utf8")).samples.map((s) => s.payload).find(pick);
  const patch = `*** Begin Patch\n*** Update File: ${FILE}\n@@\n+${LITERAL}\n*** End Patch`;

  // Per host: the adapter asset, the session's start and stop, and the write as that host sends it.
  // `holds` is whether Stop holds the turn on that write: a whole-file write that does not say what it replaced holds nothing.
  const HOSTS = [
    {
      name: "claude", adapter: "host-claude.cjs", holds: true,
      start: () => ({ ...sample("claude-SessionStart"), cwd: tmp, session_id: sid }),
      write: (before, after) => ({ ...sample("claude-PostToolUse", (p) => p.tool_name === "Write"), cwd: tmp, session_id: sid, tool_input: { file_path: path.join(tmp, FILE), content: after }, tool_response: { type: "update", originalFile: before } }),
      stop: () => ({ ...sample("claude-Stop"), cwd: tmp, session_id: sid, stop_hook_active: false }),
    },
    {
      name: "cursor", adapter: "host-cursor.cjs", holds: false,
      start: () => ({ ...sample("cursor-sessionStart"), session_id: sid, conversation_id: sid, workspace_roots: [tmp] }),
      write: (_before, after) => ({ ...sample("cursor-postToolUse", (p) => p.tool_name === "Write"), session_id: sid, conversation_id: sid, workspace_roots: [tmp], tool_input: { file_path: path.join(tmp, FILE), content: after } }),
      stop: () => ({ ...sample("cursor-stop"), session_id: sid, conversation_id: sid, workspace_roots: [tmp] }),
    },
    {
      name: "codex", adapter: "host-codex.cjs", holds: true,
      start: () => ({ ...sample("codex-SessionStart"), cwd: tmp, session_id: sid }),
      write: () => ({ ...sample("codex-PostToolUse", (p) => p.tool_name === "apply_patch"), cwd: tmp, session_id: sid, tool_input: { command: patch } }),
      stop: () => ({ ...sample("codex-Stop"), cwd: tmp, session_id: sid, stop_hook_active: false }),
    },
    {
      name: "copilot", adapter: "host-copilot.cjs", holds: true,
      start: () => ({ ...sample("copilot-SessionStart"), cwd: tmp, session_id: sid }),
      write: () => ({ ...sample("copilot-PostToolUse", (p) => p.tool_name === "Edit"), cwd: tmp, session_id: sid, tool_input: `${patch}\n` }),
      stop: () => ({ ...sample("copilot-Stop"), cwd: tmp, session_id: sid, stop_hook_active: false }),
    },
    // OpenCode and Kilo send no stdin: their generated bridge builds this payload from the plugin hook's arguments.
    ...["opencode", "kilo"].map((name) => ({
      name, adapter: "host-bridge.cjs", holds: true,
      start: () => ({ hook_event_name: "SessionStart", session_id: sid, cwd: tmp }),
      write: () => ({ hook_event_name: "PostToolUse", session_id: sid, cwd: tmp, tool_name: "apply_patch", tool_input: { patchText: patch } }),
      stop: () => ({ hook_event_name: "Stop", session_id: sid, cwd: tmp }),
    })),
  ];

  for (const host of HOSTS) {
    describe(host.name, () => {
      let hooks;
      /** The plugin's hooks with this host's adapter as lib/host.cjs, run on one payload. */
      const run = (payload) => {
        const result = spawnSync(process.execPath, [path.join(hooks, "design-errors.cjs")], { input: JSON.stringify(payload), encoding: "utf8", cwd: tmp });
        return { code: result.status, out: result.stdout, err: result.stderr };
      };

      beforeEach(() => {
        hooks = path.join(tmp, "..", `${path.basename(tmp)}-hooks`);
        fs.cpSync(HOOKS, hooks, { recursive: true });
        fs.copyFileSync(path.join(RUNTIME, host.adapter), path.join(hooks, "lib", "host.cjs"));
      });

      afterEach(() => {
        fs.rmSync(hooks, { recursive: true, force: true });
      });

      it(host.holds ? "holds the turn on that literal at Stop" : "leaves the turn alone at Stop, the write not saying what it replaced", () => {
        run(host.start());
        const before = fs.readFileSync(path.join(tmp, FILE), "utf8");
        fs.appendFileSync(path.join(tmp, FILE), `${LITERAL}\n`);
        run(host.write(before, fs.readFileSync(path.join(tmp, FILE), "utf8")));
        const stopped = run(host.stop());
        if (host.holds) assert.ok(stopped.out.includes(FINDING), stopped.out);
        else assert.equal(stopped.out, "");
      });
    });
  }
});
