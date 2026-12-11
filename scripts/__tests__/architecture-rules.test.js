const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const { checkArchitecture, classifyFile } = require("../lib/architecture-rules.js");

const ROOT = path.resolve(__dirname, "../..");
const FIXTURES = path.join(__dirname, "fixtures/architecture-rules");

function fixture(relPath) {
  return fs.readFileSync(path.join(FIXTURES, relPath), "utf8");
}

/**
 * Thin tree walker for the sweep test only. The engine itself never reads the filesystem —
 * this is the caller that supplies its inputs from the real `plugins/` tree.
 */
function sweepPlugins() {
  const files = [];
  const pluginsDir = path.join(ROOT, "plugins");

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith(".md")) {
        files.push(full);
      }
    }
  }
  walk(pluginsDir);

  const violations = [];
  let skillsWithActions = 0;
  for (const absPath of files) {
    const relPath = path.relative(ROOT, absPath).split(path.sep).join("/");
    // The engine's own classifier decides what is governed — including `assets/` — so the
    // walker never keeps a second copy of that rule that could drift from it.
    if (!classifyFile(relPath)) continue;
    const content = fs.readFileSync(absPath, "utf8");
    let actionFileNames;
    if (path.basename(absPath) === "SKILL.md") {
      const actionsDir = path.join(path.dirname(absPath), "actions");
      actionFileNames = fs.existsSync(actionsDir)
        ? fs.readdirSync(actionsDir).filter((f) => f.endsWith(".md"))
        : [];
      if (actionFileNames.length > 0) skillsWithActions += 1;
    }
    violations.push(...checkArchitecture(relPath, content, actionFileNames));
  }
  return { violations, skillsWithActions };
}

test("a clean skill with a fully-named action yields no violations", () => {
  const content = fixture("clean-skill/SKILL.md");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-clean/SKILL.md",
    content,
    ["01-step.md"]
  );
  assert.deepEqual(violations, []);
});

test("an action file the Actions section never names yields one violation", () => {
  const content = fixture("unnamed-action-skill/SKILL.md");
  const filePath = "plugins/aidd-fixture-a/skills/03-unnamed-action/SKILL.md";
  const violations = checkArchitecture(filePath, content, [
    "01-step-one.md",
    "02-step-two.md",
  ]);

  assert.equal(violations.length, 1);
  const [violation] = violations;
  assert.equal(violation.file, filePath);
  assert.equal(violation.plugin, "aidd-fixture-a");
  const lines = content.split("\n");
  assert.equal(lines[violation.line - 1].trim(), "## Actions");
});

test("a stem that is a substring of a sibling action's stem is not mistaken for a mention", () => {
  const content = fixture("stem-substring-skill/SKILL.md");
  const filePath = "plugins/aidd-fixture-a/skills/05-stem-substring/SKILL.md";
  const violations = checkArchitecture(filePath, content, [
    "01-assert.md",
    "02-assert-architecture.md",
  ]);

  assert.equal(violations.length, 1);
  const [violation] = violations;
  assert.match(violation.message, /"01-assert\.md"/);
});

test("a deleted table row is still caught when unrelated prose loosely contains its word", () => {
  // Regression for the substring-over-prose bug: "Run them in order, `01 → 04`. The plan is
  // the culmination." contains the word "plan" in ordinary prose, not as a table cell, an
  // actions/ path, or a backticked .md filename — so it must not count as naming 04-plan.md.
  const content = fixture("deleted-row-masked-by-prose-skill/SKILL.md");
  const filePath = "plugins/aidd-fixture-a/skills/09-deleted-row/SKILL.md";
  const violations = checkArchitecture(filePath, content, ["01-frame.md", "04-plan.md"]);

  assert.equal(violations.length, 1);
  const [violation] = violations;
  assert.match(violation.message, /"04-plan\.md"/);
});

test("a skill whose Actions section and action files agree yields no violations", () => {
  const content = fixture("clean-skill/SKILL.md");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-clean/SKILL.md",
    content,
    ["01-step.md"]
  );
  assert.deepEqual(violations, []);
});

test("sweeping the repository's own plugins/ tree yields zero violations", () => {
  const { violations, skillsWithActions } = sweepPlugins();
  assert.deepEqual(violations, []);
  // A sweep that never actually exercised a skill with action files would pass the same way —
  // this pins the sweep to the measured count so it cannot go vacuously green.
  assert.equal(skillsWithActions, 58);
});

test("a table that declares no action column cites nothing, whatever its cells read", () => {
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-glossary/SKILL.md",
    fixture("glossary-column-skill/SKILL.md"),
    ["01-step.md"]
  );
  assert.equal(violations.length, 1);
  assert.equal(violations[0].rule, "router-coherence");
  assert.match(violations[0].message, /never names action file "01-step\.md"/);
});

test("a name in a column other than the action column does not cite that action", () => {
  const content = [
    "# Two column skill",
    "",
    "## Actions",
    "",
    "| # | Action | Next |",
    "| --- | --- | --- |",
    "| 01 | `01-first.md` | second |",
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-two-column/SKILL.md",
    content,
    ["01-first.md", "02-second.md"]
  );
  assert.equal(violations.length, 1);
  assert.match(violations[0].message, /never names action file "02-second\.md"/);
});

test("a skill holding action files with no Actions section at all is refused", () => {
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-no-section/SKILL.md",
    fixture("no-actions-section-skill/SKILL.md"),
    ["01-step.md"]
  );
  assert.equal(violations.length, 1);
  assert.equal(violations[0].rule, "router-coherence");
  assert.match(violations[0].message, /no "## Actions" section/);
});

const leanRouterPath = "plugins/aidd-fixture-a/skills/01-lean/SKILL.md";
const leanRouter = [
  "# Lean skill",
  "",
  "```mermaid",
  "flowchart LR",
  '  first["first<br>actions/01-first.md"] --> second["second<br>actions/02-second.md"]',
  "```",
  "",
  "## Transversal rules",
  "",
  "- Keep scope.",
].join("\n");

test("a glossary table before the router does not blind the router's own column", () => {
  const content = [
    "# Two table skill",
    "",
    "## Actions",
    "",
    "| Term | Synonym |",
    "| --- | --- |",
    "| step | move |",
    "",
    "| # | Action | Role |",
    "| --- | --- | --- |",
    "| 01 | `01-first.md` | Do it |",
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-two-table/SKILL.md",
    content,
    ["01-first.md"]
  );
  assert.deepEqual(violations, []);
});

test("a blank line splitting the router table is refused once, at the rows it cut off", () => {
  const content = [
    "# Split table skill",
    "",
    "## Actions",
    "",
    "| # | Action | Role |",
    "| --- | --- | --- |",
    "| 01 | `01-first.md` | Do it |",
    "",
    "| 02 | `02-second.md` | Then this |",
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-split/SKILL.md",
    content,
    ["01-first.md", "02-second.md"]
  );
  assert.equal(violations.length, 1);
  assert.match(violations[0].message, /:9 .*no separator/);
});

test("a glossary with no separator under the router cites nothing", () => {
  const content = [
    "# Glossary skill",
    "",
    "## Actions",
    "",
    "| Action | When |",
    "| --- | --- |",
    "| `01-keep.md` | a |",
    "",
    "| role | the caller |",
    "| scope | the ask |",
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-glossary/SKILL.md",
    content,
    ["01-keep.md", "02-role.md"]
  );
  assert.equal(violations.length, 1);
  assert.match(violations[0].message, /:9 .*no separator/);
});

test("a glossary under the router with its own separator leaves a deleted row unnamed", () => {
  const content = [
    "# Glossary skill",
    "",
    "## Actions",
    "",
    "| Action | When |",
    "| --- | --- |",
    "| `01-keep.md` | a |",
    "",
    "| Term | Meaning |",
    "| --- | --- |",
    "| role | the caller |",
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-glossary-table/SKILL.md",
    content,
    ["01-keep.md", "02-role.md"]
  );
  assert.equal(violations.length, 1);
  assert.match(violations[0].message, /never names action file "02-role\.md"/);
});

test("a two-dash separator row still marks the header it follows", () => {
  const content = [
    "# Short rule skill",
    "",
    "## Actions",
    "",
    "| # | Action | Does |",
    "| -- | --- | --- |",
    "| 01 | `01-first.md` | Do it |",
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-short-rule/SKILL.md",
    content,
    ["01-first.md"]
  );
  assert.deepEqual(violations, []);
});

test("a plural Actions header declares the action column too", () => {
  const content = [
    "# Plural header skill",
    "",
    "## Actions",
    "",
    "| # | Actions | Role |",
    "| --- | --- | --- |",
    "| 01 | `01-first.md` | Do it |",
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-plural/SKILL.md",
    content,
    ["01-first.md"]
  );
  assert.deepEqual(violations, []);
});

function routerWithCell(cell) {
  return [
    "# Alias skill",
    "",
    "## Actions",
    "",
    "| # | Action | Role |",
    "| --- | --- | --- |",
    `| 01 | ${cell} | Do it |`,
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
}

test("a bare alias in the action table does not cite the action file", () => {
  for (const cell of ["collect", "`collect`"]) {
    const violations = checkArchitecture(
      "plugins/aidd-fixture-a/skills/01-alias/SKILL.md",
      routerWithCell(cell),
      ["01-collect.md"]
    );
    assert.equal(violations.length, 1, cell);
    assert.match(violations[0].message, /never names action file "01-collect\.md"/);
  }
});

test("a link to the action file in the action table cites it", () => {
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-alias/SKILL.md",
    routerWithCell("[01-collect.md](actions/01-collect.md)"),
    ["01-collect.md"]
  );
  assert.deepEqual(violations, []);
});

test("two action files sharing a stem are not both covered by one citation", () => {
  const content = [
    "# Shared stem skill",
    "",
    "## Actions",
    "",
    "| # | Action | Role |",
    "| --- | --- | --- |",
    "| 01 | `plan` | Do it |",
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-shared-stem/SKILL.md",
    content,
    ["01-plan.md", "04-plan.md"]
  );
  assert.equal(violations.length, 2);
  assert.match(violations[0].message, /never names action file "01-plan\.md"/);
  assert.match(violations[1].message, /never names action file "04-plan\.md"/);
});

test("a numbered name without its .md extension does not cite the action file", () => {
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-alias/SKILL.md",
    routerWithCell("01-collect"),
    ["01-collect.md"]
  );
  assert.equal(violations.length, 1);
  assert.match(violations[0].message, /never names action file "01-collect\.md"/);
});

test("two action files sharing a stem are each cited by their file name", () => {
  const content = [
    "# Shared stem skill",
    "",
    "## Actions",
    "",
    "| Action | Does |",
    "| --- | --- |",
    "| `01-plan.md` | draft it |",
    "| `04-plan.md` | revise it |",
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-shared-stem-numbered/SKILL.md",
    content,
    ["01-plan.md", "04-plan.md"]
  );
  assert.deepEqual(violations, []);
});

test("a fenced example table inside the Actions section cites nothing", () => {
  const content = [
    "# Fenced example skill",
    "",
    "## Actions",
    "",
    "| # | Action | Role |",
    "| --- | --- | --- |",
    "| 01 | `01-first.md` | Do it |",
    "",
    "An example of the shape a router takes:",
    "",
    "```md",
    "| 02 | `02-second.md` | Then this |",
    "```",
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-fenced/SKILL.md",
    content,
    ["01-first.md", "02-second.md"]
  );
  assert.equal(violations.length, 1);
  assert.match(violations[0].message, /never names action file "02-second\.md"/);
});

test("a fenced actions/<name>.md path still cites, the way 10-batch does", () => {
  const content = [
    "# Fenced path skill",
    "",
    "## Actions",
    "",
    "```md",
    "actions/01-only.md",
    "```",
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-fenced-path/SKILL.md",
    content,
    ["01-only.md"]
  );
  assert.deepEqual(violations, []);
});

test("a fenced ## heading inside the Actions section does not end it early", () => {
  const content = [
    "# Fenced heading skill",
    "",
    "## Actions",
    "",
    "```md",
    "## Actions",
    "```",
    "",
    "| # | Action | Role |",
    "| --- | --- | --- |",
    "| 01 | `01-first.md` | Do it |",
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-fenced-heading/SKILL.md",
    content,
    ["01-first.md"]
  );
  assert.deepEqual(violations, []);
});

test("a backticked file name inside a fenced example does not cite", () => {
  const fence = "```";
  const content = [
    "# Fenced filename skill",
    "",
    "## Actions",
    "",
    `${fence}md`,
    "| Action | When |",
    "| --- | --- |",
    `| ${"`"}02-gone.md${"`"} | b |`,
    fence,
    "",
    "| Action | When |",
    "| --- | --- |",
    "| `01-keep.md` | a |",
    "",
    "## Transversal rules",
    "",
    "- Nothing.",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-fenced-name/SKILL.md",
    content,
    ["01-keep.md", "02-gone.md"]
  );
  assert.equal(violations.length, 1);
  assert.match(violations[0].message, /never names action file "02-gone\.md"/);
});

test("a fence nobody closed is not read as a fence at all", () => {
  const content = [
    "# Unterminated fence skill",
    "",
    "## Actions",
    "",
    "```md",
    "| # | Action | Role |",
    "| --- | --- | --- |",
    "| 01 | `01-first.md` | Do it |",
  ].join("\n");
  const violations = checkArchitecture(
    "plugins/aidd-fixture-a/skills/01-unterminated/SKILL.md",
    content,
    ["01-first.md"]
  );
  assert.deepEqual(violations, []);
});

test("a skill with a preamble flowchart needs no Actions section, only each action file's path", () => {
  assert.deepEqual(checkArchitecture(leanRouterPath, leanRouter, ["01-first.md", "02-second.md"]), []);
});

test("a skill with a preamble flowchart is refused for an action file no path names", () => {
  const violations = checkArchitecture(leanRouterPath, leanRouter, ["01-first.md", "02-second.md", "03-third.md"]);
  assert.equal(violations.length, 1);
  assert.match(violations[0].message, /never names action file "03-third\.md" by its actions\/ path/);
});

test("a skill with a preamble flowchart is refused for a flowchart that names an alias only", () => {
  const content = leanRouter.replaceAll("actions/01-first.md", "first").replaceAll("actions/02-second.md", "second");
  const violations = checkArchitecture(leanRouterPath, content, ["01-first.md", "02-second.md"]);
  assert.equal(violations.length, 2);
  assert.match(violations[0].message, /never names action file "01-first\.md" by its actions\/ path/);
  assert.match(violations[1].message, /never names action file "02-second\.md" by its actions\/ path/);
});
