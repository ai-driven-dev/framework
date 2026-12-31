const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { describe, it } = require("node:test");
const { claimedBy, globRegex } = require("../../check/engine/engine.cjs");
const { fill, validate } = require("./helpers.js");

const skill = path.resolve(__dirname, "../../../plugins/aidd-dev/skills/08-debug");
const script = path.join(skill, "scripts/validate-debug.cjs");
const contract = JSON.parse(fs.readFileSync(path.join(skill, "scripts/contract.json"), "utf8"));
const filled = fill(fs.readFileSync(path.join(skill, "assets/debug-template.md"), "utf8"));

describe("debug contract", () => {
  it("accepts the filled template", () => {
    assert.deepEqual(validate(script, "debug.md", filled), { code: 0, out: "", err: "" });
  });

  it("refuses the raw template, its placeholders unfilled", () => {
    const result = validate(script, "debug.md", fs.readFileSync(path.join(skill, "assets/debug-template.md"), "utf8"));
    assert.equal(result.code, 1);
    assert.match(result.out, /placeholder/u);
  });

  it("refuses a report whose section holds no text, though no placeholder is left", () => {
    const result = validate(script, "debug.md", filled.replace(/## Cause\n\nx\n\nx\n/u, "## Cause\n"));
    assert.equal(result.code, 1);
    assert.match(result.out, /DEBUG-01/u);
  });

  it("refuses a report that omits a section", () => {
    const result = validate(script, "debug.md", filled.replace(/## Fix location[\s\S]*$/u, ""));
    assert.equal(result.code, 1);
    assert.match(result.out, /DEBUG-01/u);
  });

  it("claims only debug.md under aidd_docs/tasks", () => {
    const claims = (rel) => claimedBy(contract.scope.map(globRegex), rel);
    assert.equal(claims("aidd_docs/tasks/2026_01/2026_01_02_fix/debug.md"), true);
    for (const rel of ["debug.md", "docs/debug.md", "aidd_docs/debug.md", "aidd_docs/memory/debug.md"]) assert.equal(claims(rel), false, rel);
  });
});
