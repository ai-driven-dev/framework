const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");
const { fill, validate } = require("./helpers.js");

const skill = path.resolve(__dirname, "../../../plugins/aidd-orchestrator/skills/01-sdlc");
const script = path.join(skill, "scripts/validate-source.cjs");
const template = fs.readFileSync(path.join(skill, "assets/source-template.md"), "utf8");
const filled = fill(template).replace("- Origin: x", "- Origin: #123");
const name = "source.md";

it("flags the raw template", () => {
  const result = validate(script, name, template);
  assert.equal(result.code, 1);
  assert.match(result.out, /SOURCE-0/u);
});

it("accepts the filled template", () => {
  assert.deepEqual(validate(script, name, filled), { code: 0, out: "", err: "" });
});

it("accepts a source without refusals or assumptions", () => {
  const bare = filled.replace(/## Handed back[\s\S]*$/u, "");
  assert.deepEqual(validate(script, name, bare), { code: 0, out: "", err: "" });
});

it("accepts a request origin", () => {
  assert.deepEqual(validate(script, name, filled.replace("#123", "request")), { code: 0, out: "", err: "" });
});

it("flags a source without its request", () => {
  const result = validate(script, name, filled.replace(/## Request\n\nx\n\n/u, ""));
  assert.equal(result.code, 1);
  assert.match(result.out, /SOURCE-01/u);
});

it("flags a source whose request is empty", () => {
  const result = validate(script, name, filled.replace("## Request\n\nx", "## Request\n"));
  assert.equal(result.code, 1);
  assert.match(result.out, /SOURCE-02 write the request under Request/u);
});

it("flags a source without its origin line", () => {
  const result = validate(script, name, filled.replace(/^- Origin:.*\n/mu, ""));
  assert.equal(result.code, 1);
  assert.match(result.out, /SOURCE-02 has no "- Origin:" line/u);
});

it("flags an origin left as a slot or empty", () => {
  for (const value of ["", "{{ticket reference, or request}}"]) {
    const result = validate(script, name, filled.replace("- Origin: #123", `- Origin: ${value}`));
    assert.equal(result.code, 1);
    assert.match(result.out, /SOURCE-02 "- Origin:" is empty or still a placeholder/u);
  }
});
