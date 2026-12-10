const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { describe, it, beforeEach, afterEach } = require("node:test");

const SKILL = path.resolve(__dirname, "../../plugins/aidd-context/skills/04-skill-generate");
const WRITER = path.join(SKILL, "scripts/write-skill.cjs");
const SCAFFOLD = path.join(SKILL, "scripts/scaffold-skill.cjs");

/**
 * The skill writer: the model writes the skill once, at one host root, and the writer publishes
 * that tree to every other target root, with each host's own frontmatter fields in its copy only.
 */

const NAME = "verification-echo";
const SOURCE = `.claude/skills/${NAME}`;
const PLAN = {
  name: NAME,
  description: "Echoes the given text, when the user asks for a verification echo.",
  actions: [{ slug: "echo", title: "Echo", next: [{ end: "echoed" }] }],
};

let project;

function writeSource(dir = SOURCE) {
  const full = path.join(project, dir);
  const scaffold = spawnSync(process.execPath, [SCAFFOLD, "-", full], { input: JSON.stringify(PLAN), encoding: "utf8" });
  assert.equal(scaffold.status, 0, scaffold.stdout);
  for (const file of ["SKILL.md", "actions/01-echo.md"]) {
    const text = fs.readFileSync(path.join(full, file), "utf8");
    fs.writeFileSync(path.join(full, file), text.replace(/^> Fill every.*\n/mu, "").replace(/\{\{[^}\n]+\}\}/gu, "Filled."));
  }
}

function write(request, tools, ...extra) {
  const result = spawnSync(process.execPath, [WRITER, "--project", project, "--tools", tools, "--input", "-", ...extra], {
    input: JSON.stringify(request),
    encoding: "utf8",
  });
  assert.equal(result.stderr, "");
  const out = JSON.parse(result.stdout);
  return { code: result.status, out, err: out.error?.message ?? "" };
}

const read = (file) => fs.readFileSync(path.join(project, file), "utf8");
const exists = (file) => fs.existsSync(path.join(project, file));
const frontmatterOf = (file) => /^---\n([\s\S]*?)\n---\n/u.exec(read(file))[1];
const request = (extra = {}) => ({ name: NAME, source: SOURCE, ...extra });

describe("skill writer", () => {
  beforeEach(() => {
    project = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "skill-writer-")));
    writeSource();
  });
  afterEach(() => fs.rmSync(project, { recursive: true, force: true }));

  it("publishes the source tree to each other target root, every file copied", () => {
    const { code, out, err } = write(request(), "claude,cursor,kiro");
    assert.equal(code, 0, err);
    for (const root of [".cursor/skills", ".kiro/skills"]) {
      assert.equal(read(`${root}/${NAME}/SKILL.md`), read(`${SOURCE}/SKILL.md`));
      assert.equal(read(`${root}/${NAME}/actions/01-echo.md`), read(`${SOURCE}/actions/01-echo.md`));
    }
    const operations = Object.fromEntries(out.files.map((file) => [file.path, file.operation]));
    assert.equal(operations[`${SOURCE}/SKILL.md`], "unchanged");
    assert.equal(operations[`.cursor/skills/${NAME}/actions/01-echo.md`], "create");
  });

  it("writes each host's native fields in its own copy only", () => {
    const { code, err } = write(request({ nativeOptions: { claude: { "disable-model-invocation": true } } }), "claude,cursor");
    assert.equal(code, 0, err);
    assert.match(frontmatterOf(`${SOURCE}/SKILL.md`), /^name: verification-echo\ndescription: .*\ndisable-model-invocation: true$/u);
    assert.doesNotMatch(read(`.cursor/skills/${NAME}/SKILL.md`), /disable-model-invocation/u);
  });

  it("keeps the native fields of a host the request leaves out, and clears them on an empty object", () => {
    write(request({ nativeOptions: { claude: { "disable-model-invocation": true } } }), "claude,cursor");
    assert.equal(write(request(), "claude,cursor").code, 0);
    assert.match(read(`${SOURCE}/SKILL.md`), /disable-model-invocation: true/u);
    assert.equal(write(request({ nativeOptions: { claude: {} } }), "claude,cursor", "--force").code, 0);
    assert.doesNotMatch(read(`${SOURCE}/SKILL.md`), /disable-model-invocation/u);
  });

  it("previews with --plan and writes nothing", () => {
    const { code, out } = write(request(), "claude,cursor", "--plan");
    assert.equal(code, 0);
    assert.ok(out.files.some((file) => file.path === `.cursor/skills/${NAME}/SKILL.md` && file.operation === "create"));
    assert.equal(exists(".cursor"), false);
  });

  it("refuses to overwrite a changed copy without --force", () => {
    write(request(), "claude,cursor");
    fs.appendFileSync(path.join(project, `.cursor/skills/${NAME}/actions/01-echo.md`), "local edit\n");
    const { code, err } = write(request(), "claude,cursor");
    assert.equal(code, 1);
    assert.match(err, /--force/u);
    assert.equal(write(request(), "claude,cursor", "--force").code, 0);
    assert.equal(read(`.cursor/skills/${NAME}/actions/01-echo.md`), read(`${SOURCE}/actions/01-echo.md`));
  });

  it("refuses a source that breaks the skill contract, with each finding as file:line, writing nothing", () => {
    fs.rmSync(path.join(project, SOURCE, "actions"), { recursive: true });
    const { code, err } = write(request(), "claude,cursor");
    assert.equal(code, 1);
    assert.match(err, /SKILL\.md:\d+ SKILL-06 /u);
    assert.equal(exists(".cursor"), false);
  });

  it("refuses a source whose SKILL.md names another skill", () => {
    const { code, err } = write(request({ name: "other-skill" }), "claude,cursor");
    assert.equal(code, 1);
    assert.match(err, /other-skill/u);
  });

  it("refuses a source outside the project or without SKILL.md", () => {
    assert.equal(write(request({ source: "../elsewhere" }), "claude").code, 1);
    assert.equal(write(request({ source: ".cursor/skills/absent" }), "claude").code, 1);
  });

  it("writes Codex, Antigravity and Kimi once, at their shared root", () => {
    const { code, out } = write(request(), "claude,codex,antigravity,kimi");
    assert.equal(code, 0);
    assert.equal(out.files.filter((file) => file.path === `.agents/skills/${NAME}/SKILL.md`).length, 1);
  });

  it("refuses different native fields for hosts that share one root", () => {
    const { code, err } = write(request({ nativeOptions: { antigravity: { a: 1 }, kimi: { a: 2 } } }), "claude,antigravity,kimi");
    assert.equal(code, 1);
    assert.match(err, /\.agents\/skills/u);
  });

  it("refuses native fields for Codex, whose skill frontmatter holds only name and description", () => {
    const { code, err } = write(request({ nativeOptions: { codex: { model: "x" } } }), "claude,codex");
    assert.equal(code, 1);
    assert.match(err, /^codex: /u);
  });

  it("updates an existing copy at the alternate root that holds it", () => {
    fs.cpSync(path.join(project, SOURCE), path.join(project, `.codex/skills/${NAME}`), { recursive: true });
    const { code, out } = write(request(), "claude,codex");
    assert.equal(code, 0);
    assert.ok(out.files.every((file) => !file.path.startsWith(".agents/")));
    assert.equal(exists(".agents"), false);
  });

  it("refuses a native field that names the skill's identity", () => {
    const { code, err } = write(request({ nativeOptions: { cursor: { description: "x" } } }), "claude,cursor");
    assert.equal(code, 1);
    assert.match(err, /description is managed by the writer/u);
  });
});
