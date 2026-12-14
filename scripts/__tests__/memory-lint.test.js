const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { lintFile } = require("../../plugins/aidd-context/skills/02-project-memory/scripts/lib/memory-lint.cjs");
const { RULES } = require("../../plugins/aidd-context/skills/02-project-memory/scripts/lib/memory-rules.cjs");

const MEMORY = "aidd_docs/memory";
const words = (count, word = "word") => Array(count).fill(word).join(" ");

/** A throwaway project: `memory` maps a name under the bank to its text, `files` anything else. */
function project(memory, files = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "memory-lint-"));
  for (const [name, text] of Object.entries(memory)) write(root, `${MEMORY}/${name}`, text);
  for (const [name, text] of Object.entries(files)) write(root, name, text);
  return root;
}

function write(root, name, text) {
  const full = path.join(root, name);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
}

/** The first question of the template `name`, as a project leaves it when it never answers. */
function slotOf(name, index = 0) {
  const templates = path.resolve(__dirname, "../../plugins/aidd-context/skills/02-project-memory/assets/templates/memory");
  return [...fs.readFileSync(path.join(templates, name), "utf8").matchAll(/\{\{[^{}\n]*\}\}/gu)][index][0];
}

function lint(text, files = {}, others = {}, name = "a.md") {
  const root = project({ [name]: text, ...others }, files);
  try {
    return lintFile(root, `${MEMORY}/${name}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

const ids = (problems) => problems.map((problem) => problem.rule);

test("M1: a prose line over 25 words is an error on its line", () => {
  const problems = lint(`# T\n\n${words(26)}\n`);
  assert.deepEqual(problems.map(({ rule, severity, line }) => [rule, severity, line]), [["M1", "error", 3]]);
});

test("M1: 25 words, tables, lists, headings, quotes, comments and fences stay quiet", () => {
  const text = [
    "# " + words(30),
    words(25),
    "| " + words(30) + " |",
    "- " + words(30),
    "1. " + words(30),
    "> " + words(30),
    "<!-- " + words(30) + " -->",
    "<!--",
    words(30),
    "-->",
    "```",
    words(30),
    "```",
    "```mermaid",
    words(30),
    "```",
  ].join("\n");
  assert.deepEqual(ids(lint(text)).filter((id) => id === "M1"), []);
});

// M1 counts words per sentence of the paragraph a reader sees, so a wrapped line is not an escape.
const m1 = (text) => lint(text).filter(({ rule }) => rule === "M1").map(({ line, endLine }) => [line, endLine]);

test("M1: a hard-wrapped sentence is counted whole and reported on every line it spans", () => {
  assert.deepEqual(m1(`# T\n\n${words(15)}\n${words(15)}\n`), [[3, 4]]);
  assert.deepEqual(m1(`# T\n\n${words(15)}\n${words(10)}\n`), []);
});

test("M1: sentences are counted apart: a long line of short sentences is quiet, a long sentence is not", () => {
  assert.deepEqual(m1(`# T\n\n${words(20)}. ${words(20)}. ${words(20)}.\n`), []);
  assert.deepEqual(m1(`# T\n\n${words(5)}. ${words(30)}.\n`), [[3, 3]]);
});

test("M1: a labelled line ending in a hard break is a unit of its own", () => {
  const labels = Array.from({ length: 5 }, (_, index) => `Owner ${index}: ${words(8)}  `).join("\n");
  assert.deepEqual(m1(`# T\n\n${labels}\n`), []);
});

test("M1: front matter, an HTML comment opened mid-line, list continuation lines and quotes are not prose", () => {
  assert.deepEqual(m1(`---\nsummary: ${words(30)}\n---\n# T\n`), []);
  assert.deepEqual(m1(`# T\n\nText <!-- start\n${words(30)}\n-->\n`), []);
  assert.deepEqual(m1(`# T\n\n- item\n  ${words(30)}\n${words(30)}\n`), []);
  assert.deepEqual(m1(`# T\n\n- item\n\n  ${words(30)}\n`), []);
  assert.deepEqual(m1(`# T\n\n- item\n\n${words(30)}\n`), [[5, 5]], "a prose line after the list is prose again");
});

test("M1: every fence form is code: nested, tilde, quoted, indented and indented inside a list", () => {
  const long = words(30);
  const forms = {
    nested: `\`\`\`\`md\n\`\`\`\n${long}\n\`\`\`\n${long}\n\`\`\`\`\n`,
    tilde: `~~~\n\`\`\`\n${long}\n~~~\n`,
    quoted: `> \`\`\`\n> ${long}\n> \`\`\`\n`,
    indented: `Intro.\n\n    ${long}\n`,
    inList: `- item\n\n  \`\`\`\n  ${long}\n  \`\`\`\n`,
  };
  for (const [form, body] of Object.entries(forms)) assert.deepEqual(m1(`# T\n\n${body}`), [], form);
  assert.deepEqual(m1(`# T\n\n~~~\n\`\`\`\n~~~\n${long}\n`), [[6, 6]], "a tilde fence is closed by a tilde, and prose follows");
});

test("M2: front matter is not read", () => {
  assert.deepEqual(ids(lint("---\nupdated: 2026-05-01\n---\n# T\n")), []);
});

test("M6: the 400 words are counted outside code and diagrams", () => {
  const code = `\`\`\`mermaid\n${Array(120).fill(`A --> B and C`).join("\n")}\n\`\`\`\n`;
  const body = Array(35).fill(`- ${words(10)}`).join("\n");
  assert.deepEqual(ids(lint(`# T\n\n${body}\n\n${code}`)), []);
  assert.deepEqual(ids(lint(`# T\n\n${Array(41).fill(`- ${words(10)}`).join("\n")}\n\n${code}`)), ["M6"]);
});

test("M2: a date is a warning, never an error", () => {
  assert.deepEqual(lint("# T\n\nDated 2026-01-31 here.\n").map(({ rule, severity }) => [rule, severity]), [["M2", "warning"]]);
});

test("each error carries its excerpt and a non-empty fix apart, as the findings formatter prints them", () => {
  const parts = (text, files) => {
    const [{ excerpt, fix }] = lint(text, files);
    assert.ok(fix, "a finding without a fix");
    return excerpt;
  };
  assert.equal(parts(`# T\n\n${words(26)}\n`), "26 words, over the recommended 25");
  assert.equal(parts("# T\n\nShipped 2026-01-02.\n"), "2026-01-02");
  assert.equal(parts("# T\n\nSee `src/gone.cfg`.\n", { "src/here.cfg": "" }), "src/gone.cfg");
  assert.equal(parts(`# T\n\n- ${words(36)}\n`), undefined);
});

test("an excerpt over 40 characters is cut with an ellipsis", () => {
  const long = "x".repeat(60);
  assert.equal(lint(`# T\n\nSee \`src/${long}.cfg\`.\n`, { "src/here.cfg": "" })[0].message, `\`src/${"x".repeat(35)}…\` names nothing on disk`);
});

// Counts and time words as seen in real banks: a stale count versus a constant needs judgment.
const COUNTS_AND_TIME_WORDS = [
  "9 plugins ship, 3 off the curated install path",
  "Config: `release-please-config.json`, eleven packages.",
  "The suite holds 2718 tests across 582 files",
  "Retention lasts 30 days.",
  "A pool of 100 connections.",
  "It is currently slow.",
  "HTML for now.",
  "Actuellement, le format est HTML.",
  "Pour l'instant douze routes.",
];

test("M2: a count or a time word stays quiet, whatever the language", () => {
  for (const line of COUNTS_AND_TIME_WORDS) assert.deepEqual(ids(lint(`# T\n\n${line}\n`)), [], line);
});

test("M2: a date in a fence stays quiet", () => {
  assert.deepEqual(ids(lint("# T\n\n```\n2026-01-01\n```\n")), []);
});

const VCS_SLOT = slotOf("vcs.md", 2);

test("M3: a slot copied from the template of the same name and left unfilled is an error, fences included", () => {
  const found = lint(`# VCS\n\n- ${VCS_SLOT}\n\n\`\`\`\n${VCS_SLOT}\n\`\`\`\n`, {}, {}, "vcs.md");
  assert.deepEqual(found.map(({ rule, severity, line }) => [rule, severity, line]), [["M3", "error", 3], ["M3", "error", 6]]);
});

test("M3: a slot of another template, a {{ of GitHub Actions, TODO and TBD are never flagged", () => {
  const text = [
    "# VCS",
    "",
    "- Publish reads `${{ secrets.NPM_TOKEN }}`.",
    "- Handlebars: `{{user.name}}`",
    "- No TODO left in code: open an issue instead.",
    "- TBD",
    "",
    "```yaml",
    "token: ${{ secrets.X }}",
    "```",
    `- ${slotOf("testing.md", 0)}`,
  ].join("\n");
  assert.deepEqual(ids(lint(text, {}, {}, "vcs.md")), []);
  assert.deepEqual(ids(lint(`# T\n\n- ${VCS_SLOT}\n`)), [], "a file with no template of its name has no slot");
});

test("M3: every question of every template is found when its file keeps it", () => {
  for (const name of ["architecture.md", "ecosystem.md", "ui.md"]) {
    const text = `# T\n\n- ${slotOf(name, 0)}\n`;
    assert.deepEqual(ids(lint(text, {}, {}, name)), ["M3"], name);
  }
});

// A build copies the skill's scripts and templates side by side, wherever it puts the skill.
test("M3 finds the templates beside the skill in a built layout, and flags nothing without them", () => {
  const skillSource = path.resolve(__dirname, "../../plugins/aidd-context/skills/02-project-memory");
  const skill = ".claude/skills/aidd-context-02-project-memory";
  for (const withTemplates of [true, false]) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "memory-layout-"));
    try {
      fs.cpSync(path.join(skillSource, "scripts"), path.join(root, skill, "scripts"), { recursive: true });
      if (withTemplates) fs.cpSync(path.join(skillSource, "assets/templates"), path.join(root, skill, "assets/templates"), { recursive: true });
      const script = `const { RULES } = require(${JSON.stringify(path.join(root, skill, "scripts/lib/memory-rules.cjs"))});\nconsole.log(RULES.find((rule) => rule.id === "M3").check({ file: "aidd_docs/memory/vcs.md", text: process.argv[1] }).length);`;
      const run = spawnSync(process.execPath, ["-e", script, `# V\n\n- ${slotOf("vcs.md", 2)}\n`], { encoding: "utf8" });
      assert.equal(run.stdout.trim(), withTemplates ? "1" : "0", `${withTemplates ? "" : "without templates: "}${run.stderr}`);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test("M3: with no templates folder beside the library, nothing is flagged", () => {
  const [rule] = RULES.filter(({ id }) => id === "M3");
  const none = rule.check({ file: `${MEMORY}/vcs.md`, text: `# T\n\n- ${VCS_SLOT}\n`, templates: null });
  assert.deepEqual(none, []);
});

test("M4: a backticked path under a real top-level entry that does not exist is an error", () => {
  const problems = lint("# T\n\nSee `src/gone.cfg`.\n", { "src/here.cfg": "" });
  assert.deepEqual(problems.map(({ rule, line }) => [rule, line]), [["M4", 3]]);
});

test("M4: a path that exists beside the citing file is a sibling, not a dead path", () => {
  assert.deepEqual(ids(lint("# T\n\nSee `architecture.md`.\n", { "ARCHITECTURE.md": "" }, { "architecture.md": "# A\n" })), []);
});

test("M5: a bullet or a table cell over 35 words is a warning", () => {
  const bullet = lint(`# T\n\n- ${words(36)}\n`);
  assert.deepEqual(bullet.map(({ rule, severity }) => [rule, severity]), [["M5", "warning"]]);
  const cell = lint(`# T\n\n| a | b |\n| - | - |\n| x | ${words(36)} |\n`);
  assert.deepEqual(ids(cell), ["M5"]);
  assert.deepEqual(ids(lint(`# T\n\n- ${words(35)}\n`)), []);
});

test("M6: a file over 400 words is a warning", () => {
  const body = Array(41).fill(`- ${words(10)}`).join("\n");
  const problems = lint(`# T\n\n${body}\n`);
  assert.deepEqual(problems.map(({ rule, severity }) => [rule, severity]), [["M6", "warning"]]);
  assert.deepEqual(ids(lint(`# T\n\n- ${words(30)}\n`)), []);
});

test("M7: a sentence of 12 words found in another memory file is a warning naming that file", () => {
  const sentence = "the quick brown fox jumps over the lazy dog every single morning again";
  const problems = lint(`# T\n\n- ${sentence}\n`, {}, { "b.md": `# B\n\n${sentence}.\n` });
  assert.deepEqual(problems.map(({ rule, severity, line, excerpt }) => [rule, severity, line, excerpt]), [["M7", "warning", 3, "aidd_docs/memory/b.md"]]);
  assert.deepEqual(ids(lint(`# T\n\n- ${sentence}\n`, {}, { "b.md": "# B\n\nsomething else entirely\n" })), []);
  assert.deepEqual(ids(lint(`# T\n\n- ${sentence}\n`, {}, { "b.md": "# B\n\nshort words only here\n" })), []);
});

const GATE_TABLE = "| Command | When | Proves |\n| --- | --- | --- |\n| `make test` | after a task | the suite |\n";
const GATES = (parts) => `# Coding Assertions\n\n## Gates\n\n${parts.map(([name, body]) => `### ${name}\n\n${body}`).join("\n")}`;
const FULL_GATES = GATES([["Agent", GATE_TABLE], ["Hooks", GATE_TABLE], ["CI", GATE_TABLE]]);

test("M8: coding-assertions.md with Agent, Hooks and CI tables under Gates is quiet", () => {
  assert.deepEqual(ids(lint(FULL_GATES, {}, {}, "coding-assertions.md")), []);
});

test("M8: a coding-assertions.md missing a Gates subsection is an error naming it, on the Gates heading", () => {
  const problems = lint(GATES([["Hooks", GATE_TABLE], ["CI", GATE_TABLE]]), {}, {}, "coding-assertions.md");
  assert.deepEqual(ids(problems), ["M8"]);
  assert.equal(problems[0].severity, "error");
  assert.equal(problems[0].line, 3);
  assert.equal(problems[0].offending, "### Agent");
});

test("M8: a Gates subsection with no table is an error, the old single table too", () => {
  const empty = GATES([["Agent", "Run it.\n"], ["Hooks", GATE_TABLE], ["CI", GATE_TABLE]]);
  assert.deepEqual(ids(lint(empty, {}, {}, "coding-assertions.md")), ["M8"]);
  const old = `# Coding Assertions\n\n## Gates\n\n${GATE_TABLE}`;
  assert.deepEqual(ids(lint(old, {}, {}, "coding-assertions.md")), ["M8", "M8", "M8"]);
});

test("M8: a file with no Gates heading is one error, on line 1", () => {
  const problems = lint("# Coding Assertions\n", {}, {}, "coding-assertions.md");
  assert.deepEqual(problems.map((found) => [found.rule, found.line, found.offending]), [["M8", 1, "## Gates"]]);
});

test("M8: a heading inside a fence is no subsection, and another file is never judged", () => {
  const fenced = `# Coding Assertions\n\n## Gates\n\n\`\`\`\n### Agent\n${GATE_TABLE}\`\`\`\n`;
  assert.equal(ids(lint(fenced, {}, {}, "coding-assertions.md")).length, 3);
  assert.deepEqual(ids(lint("# T\n", {}, {}, "testing.md")), []);
});

test("M8: it requires the Gates tables its own template holds, not a fixed list", () => {
  const [rule] = RULES.filter(({ id }) => id === "M8");
  const templates = fs.mkdtempSync(path.join(os.tmpdir(), "memory-template-"));
  try {
    write(templates, "memory/coding-assertions.md", `# T\n\n## Gates\n\n${GATES([["Local", GATE_TABLE], ["Notes", "Prose.\n"]]).split("## Gates\n\n")[1]}`);
    const check = (text) => rule.check({ file: `${MEMORY}/coding-assertions.md`, text, templates: path.join(templates, "memory") }).map((found) => found.offending);
    assert.deepEqual(check(GATES([["Local", GATE_TABLE]])), []);
    assert.deepEqual(check(GATES([["Agent", GATE_TABLE]])), ["### Local"]);
    assert.deepEqual(rule.check({ file: `${MEMORY}/coding-assertions.md`, text: "# T\n", templates: null }), []);
  } finally {
    fs.rmSync(templates, { recursive: true, force: true });
  }
});

test("errors come before warnings", () => {
  const problems = lint(`# T\n\n- ${words(36)}\n\n${words(26)}\n`);
  assert.deepEqual(ids(problems), ["M1", "M5"]);
});

test("a rule that throws drops out of the findings, the others still report", () => {
  const rules = [{ id: "M9", severity: "error", check: () => { throw new Error("boom"); } }, ...RULES];
  const root = project({ "a.md": `# T\n\n${words(26)}\n` });
  try {
    assert.deepEqual(ids(lintFile(root, `${MEMORY}/a.md`, rules)), ["M1"]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("lintFile gives nothing for README.md, a file under internal/ or external/, or a project with no bank", () => {
  const text = `# T\n\n${words(30)}\n\n- Date: 2026-09-01\n`;
  const root = project({ "README.md": text, "internal/decisions/x.md": text, "external/y.md": text });
  const bare = fs.mkdtempSync(path.join(os.tmpdir(), "memory-lint-"));
  try {
    assert.deepEqual(lintFile(root, `${MEMORY}/README.md`), []);
    assert.deepEqual(lintFile(root, `${MEMORY}/internal/decisions/x.md`), []);
    assert.deepEqual(lintFile(root, `${MEMORY}/external/y.md`), []);
    assert.deepEqual(lintFile(bare, `${MEMORY}/a.md`), []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(bare, { recursive: true, force: true });
  }
});
