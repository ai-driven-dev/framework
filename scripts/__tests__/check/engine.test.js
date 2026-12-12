const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { describe, it, beforeEach, afterEach } = require("node:test");

const { lint } = require("./helpers.js");

/** The generic engine on fixture contracts: findings carry path, line, rule and fix; a broken contract stops the run. */

let dir;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "contract-engine-"));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};
const contract = (rules, extra = {}) => write("contract.json", JSON.stringify({ kind: "demo", unit: "file", rules, ...extra }));
const validate = (...targets) => lint(path.join(dir, "contract.json"), ...targets.map((t) => path.join(dir, t)));
const snapshot = () => fs.readdirSync(dir, { recursive: true }).sort().map((f) => `${f}:${fs.statSync(path.join(dir, f)).isFile() ? fs.readFileSync(path.join(dir, f), "utf8") : ""}`);

describe("engine", () => {
  it("exits 0 with no output on a valid artifact", () => {
    contract({ "DEMO-01": { op: "pattern", in: "*.md", line: 1, regex: "^# ", why: "w", fix: "start with a title" } });
    write("a.md", "# Title\n");
    assert.deepEqual(validate("a.md"), { status: 0, out: "", err: "" });
  });

  it("reports path, line, rule, fix and excerpt, and gives the same output twice", () => {
    contract({ "DEMO-01": { op: "forbidden", in: "*.md", regex: "TODO", why: "w", fix: "remove the marker" } });
    write("a.md", "# Title\n\nTODO later\n");
    const first = validate("a.md");
    assert.equal(first.status, 1);
    assert.equal(first.out, `${path.join(dir, "a.md")}:3 DEMO-01 remove the marker "TODO later"\n`);
    assert.deepEqual(validate("a.md"), first);
  });

  it("lets a crash in a custom check show its stack instead of exit 2", () => {
    contract({ "DEMO-01": { op: "custom", in: "*.md", check: "boom", why: "w", fix: "f" } });
    write("custom/boom.cjs", "module.exports = () => null.crash;\n");
    write("a.md", "x\n");
    const out = validate("a.md");
    assert.notEqual(out.status, 2);
    assert.match(out.err, /TypeError/u);
  });

  it("exits 2 on a target that does not exist", () => {
    contract({ "DEMO-01": { op: "pattern", in: "*.md", line: 1, regex: "^# ", why: "w", fix: "f" } });
    assert.equal(validate("missing.md").status, 2);
  });

  it("exits 2 on an unknown op or key", () => {
    contract({ "DEMO-01": { op: "nope", in: "*.md", why: "w", fix: "f" } });
    write("a.md", "x\n");
    const unknownOp = validate("a.md");
    assert.equal(unknownOp.status, 2);
    assert.match(unknownOp.err, /unknown op nope/u);
    contract({ "DEMO-01": { op: "links", in: "*.md", why: "w", fix: "f", extra: 1 } });
    assert.match(validate("a.md").err, /unknown key extra/u);
  });

  it("keeps a valid scope and rejects a malformed one", () => {
    contract({ "DEMO-01": { op: "links", in: "*.md", why: "w", fix: "f" } }, { scope: [".claude/agents/*.md"] });
    write("a.md", "x\n");
    assert.equal(validate("a.md").status, 0);
    for (const scope of [".claude/agents/*.md", [1], ["/abs/*.md"], ["a/../b"], [""]]) {
      contract({ "DEMO-01": { op: "links", in: "*.md", why: "w", fix: "f" } }, { scope });
      const bad = validate("a.md");
      assert.equal(bad.status, 2);
      assert.match(bad.err, /scope must be/u);
    }
  });

  it("exits 2 when a rule id does not follow the kind or the contract is not JSON", () => {
    contract({ "OTHER-01": { op: "links", in: "*.md", why: "w", fix: "f" } });
    write("a.md", "x\n");
    assert.match(validate("a.md").err, /must look like DEMO-NN/u);
    write("contract.json", "{");
    assert.equal(validate("a.md").status, 2);
  });

  it("flags a raw template, including a slot in code, and accepts a filled copy", () => {
    write("t.md", "---\nstatus: {{status}}\n---\n\n# Report {{name}}\n\n## Result\n\n```txt\n{{code}}\n```\n");
    contract({ "DEMO-01": { op: "template", in: "r.md", template: "t.md", why: "w", fix: "f" } });
    write("r.md", "---\nstatus: {{status}}\n---\n\n# Report {{name}}\n\n## Result\n\n```txt\n{{code}}\n```\n");
    const raw = validate("r.md");
    assert.equal(raw.status, 1);
    assert.match(raw.out, /DEMO-01 placeholder left/u);
    write("r.md", "---\nstatus: ok\n---\n\n# Report demo\n\n## Result\n\n```txt\nvalue\n```\n");
    assert.deepEqual(validate("r.md"), { status: 0, out: "", err: "" });
    write("r.md", "---\nstatus: ok\n---\n\n# Report demo\n\n```txt\n{{code}}\n```\n");
    assert.match(validate("r.md").out, /section "Result" missing/u);
  });

  it("reports invalid JSON and a schema mismatch with the JSON path", () => {
    write("schema.json", JSON.stringify({ type: "object", required: ["name"], properties: { name: { type: "string" }, n: { type: "integer" } }, additionalProperties: false }));
    contract({ "DEMO-01": { op: "json", in: "*.json", schema: "schema.json", why: "w", fix: "fix {problem}" } });
    write("bad.json", "{");
    assert.match(validate("bad.json").out, /DEMO-01 invalid JSON/u);
    write("m.json", '{\n  "n": "x",\n  "extra": 1\n}\n');
    const out = validate("m.json").out;
    assert.match(out, /\$ misses name/u);
    assert.match(out, /\$\.n must be integer/u);
    assert.match(out, /\$ has unknown key extra/u);
    write("ok.json", '{"name":"a","n":1}\n');
    assert.equal(validate("ok.json").status, 0);
  });

  it("never writes: every file is unchanged after a run, findings or not", () => {
    contract({ "DEMO-01": { op: "forbidden", in: "*.md", regex: "TODO", why: "w", fix: "f" } });
    write("a.md", "TODO\n");
    const before = snapshot();
    validate("a.md");
    assert.deepEqual(snapshot(), before);
  });

  it("exits 2 without a target and on a folder missing its marker", () => {
    contract({ "DEMO-01": { op: "links", in: "**/*.md", why: "w", fix: "f" } }, { unit: "folder", marker: "MAIN.md" });
    fs.mkdirSync(path.join(dir, "unit"));
    assert.equal(validate().status, 2);
    assert.match(validate("unit").err, /MAIN\.md: missing/u);
  });

  it("takes a folder holding any one of its markers, and names them all when none is there", () => {
    contract({ "DEMO-01": { op: "forbidden", in: "*.md", regex: "TODO", why: "w", fix: "f" } }, { unit: "folder", marker: ["MAIN.md", "ALT.md"] });
    write("unit/ALT.md", "x\n");
    assert.equal(validate("unit").status, 0);
    fs.mkdirSync(path.join(dir, "empty"));
    assert.match(validate("empty").err, /MAIN\.md or .*ALT\.md: missing/u);
  });

  it("rejects version and the required op, which carry nothing", () => {
    write("a.md", "x\n");
    contract({ "DEMO-01": { op: "links", in: "*.md", fix: "f" } }, { version: 1 });
    assert.match(validate("a.md").err, /unknown key version/u);
    contract({ "DEMO-01": { op: "required", in: "*.md", field: "name", fix: "f" } });
    assert.match(validate("a.md").err, /unknown op required/u);
  });

  it("needs no why, and for a file unit no in: the rule then judges the file", () => {
    contract({ "DEMO-01": { op: "forbidden", regex: "TODO", fix: "remove the marker" } });
    write("a.md", "TODO\n");
    assert.match(validate("a.md").out, /DEMO-01 remove the marker/u);
  });

  it("still needs in for a folder unit, where it picks the files a rule judges", () => {
    contract({ "DEMO-01": { op: "links", fix: "f" } }, { unit: "folder", marker: "MAIN.md" });
    write("unit/MAIN.md", "x\n");
    assert.match(validate("unit").err, /DEMO-01: in is required/u);
  });

  it("exits 2 on a template, custom check or schema that does not exist", () => {
    write("a.md", "x\n");
    contract({ "DEMO-01": { op: "template", in: "*.md", template: "none.md", fix: "f" } });
    assert.match(validate("a.md").err, /DEMO-01: .*none\.md/u);
    contract({ "DEMO-01": { op: "custom", in: "*.md", check: "none", fix: "f" } });
    assert.match(validate("a.md").err, /DEMO-01: .*none\.cjs/u);
    contract({ "DEMO-01": { op: "json", in: "*.md", schema: "none.json", fix: "f" } });
    assert.equal(validate("a.md").status, 2);
  });

  it("exits 2 on a template op without template and a custom op without check", () => {
    write("a.md", "x\n");
    contract({ "DEMO-01": { op: "template", in: "*.md", optional: ["A"], fix: "f" } });
    assert.match(validate("a.md").err, /DEMO-01: template is required/u);
    contract({ "DEMO-01": { op: "custom", in: "*.md", fix: "f" } });
    assert.match(validate("a.md").err, /DEMO-01: check is required/u);
  });

  describe("a custom check's message lives in the contract", () => {
    const run = (fix, hit) => {
      contract({ "DEMO-01": { op: "custom", in: "*.md", check: "c", fix } });
      write("custom/c.cjs", `module.exports = () => [${hit}];\n`);
      write("a.md", "x\n");
      return validate("a.md");
    };

    it("requires fix on a custom rule", () => {
      contract({ "DEMO-01": { op: "custom", in: "*.md", check: "c" } });
      write("a.md", "x\n");
      assert.match(validate("a.md").err, /DEMO-01: fix is required/u);
    });

    it("fills a string fix from the hit's values", () => {
      const out = run("name {who}", "{ line: 1, values: { who: 'it' } }");
      assert.match(out.out, /DEMO-01 name it/u);
    });

    it("picks the message of the hit's case", () => {
      const out = run({ a: "first", b: "second {x}" }, "{ line: 1, case: 'b', values: { x: 2 } }");
      assert.match(out.out, /DEMO-01 second 2/u);
    });

    it("refuses a hit that carries its own fix", () => {
      const out = run("f", "{ line: 1, fix: 'mine' }");
      assert.equal(out.status, 2);
      assert.match(out.err, /DEMO-01: .*fix/u);
    });

    it("refuses a case on a string fix", () => {
      const out = run("f", "{ line: 1, case: 'a' }");
      assert.equal(out.status, 2);
      assert.match(out.err, /DEMO-01: .*case/u);
    });

    it("refuses an unknown case", () => {
      const out = run({ a: "first" }, "{ line: 1, case: 'zz' }");
      assert.equal(out.status, 2);
      assert.match(out.err, /DEMO-01: unknown case zz/u);
    });

    it("refuses a hit without the case an object fix needs", () => {
      const out = run({ a: "first" }, "{ line: 1 }");
      assert.equal(out.status, 2);
      assert.match(out.err, /DEMO-01: .*case is required/u);
    });

    it("keeps the fix object for custom rules", () => {
      contract({ "DEMO-01": { op: "forbidden", in: "*.md", regex: "x", fix: { a: "first" } } });
      write("a.md", "x\n");
      assert.match(validate("a.md").err, /DEMO-01: fix must be a string/u);
    });

    it("refuses an empty fix object or a non-string message", () => {
      assert.match(run({}, "{ line: 1 }").err, /DEMO-01: fix is required/u);
      assert.match(run({ a: 1 }, "{ line: 1, case: 'a' }").err, /DEMO-01: fix a must be a string/u);
    });
  });

  it("exits 2 on extraKeys that is not a list of names, or names a key the template already holds", () => {
    write("a.md", "x\n");
    write("t.md", "---\nstatus: draft\n---\n\n# T\n");
    contract({ "DEMO-01": { op: "template", in: "*.md", template: "t.md", extraKeys: ["parent"], fix: "f" } });
    assert.equal(validate("a.md").status, 1);
    contract({ "DEMO-01": { op: "template", in: "*.md", template: "t.md", extraKeys: "source parent", fix: "f" } });
    assert.match(validate("a.md").err, /DEMO-01: extraKeys must be a list of names/u);
    contract({ "DEMO-01": { op: "template", in: "*.md", template: "t.md", extraKeys: [1], fix: "f" } });
    assert.match(validate("a.md").err, /DEMO-01: extraKeys must be a list of names/u);
    contract({ "DEMO-01": { op: "template", in: "*.md", template: "t.md", extraKeys: ["status"], fix: "f" } });
    assert.match(validate("a.md").err, /DEMO-01: extraKeys status is already in t\.md/u);
  });

  it("exits 2 on an optional name the template does not hold, and on a regex that does not compile", () => {
    write("a.md", "x\n");
    write("t.md", "---\nstatus: draft\n---\n\n# T\n\n## Kept\n\n### Deep\n");
    contract({ "DEMO-01": { op: "template", in: "*.md", template: "t.md", optional: ["status", "Kept", "Deep"], fix: "f" } });
    assert.equal(validate("a.md").status, 1);
    contract({ "DEMO-01": { op: "template", in: "*.md", template: "t.md", optional: ["Gone"], fix: "f" } });
    assert.match(validate("a.md").err, /DEMO-01: optional Gone is not in t\.md/u);
    contract({ "DEMO-01": { op: "forbidden", in: "*.md", regex: "(", fix: "f" } });
    assert.match(validate("a.md").err, /DEMO-01: regex/u);
  });

  it("exits 2 on a folder contract without a marker", () => {
    contract({ "DEMO-01": { op: "links", in: "**/*.md", why: "w", fix: "f" } }, { unit: "folder" });
    fs.mkdirSync(path.join(dir, "unit"));
    const result = validate("unit");
    assert.equal(result.status, 2);
    assert.match(result.err, /marker is required when unit is folder/u);
  });
});
