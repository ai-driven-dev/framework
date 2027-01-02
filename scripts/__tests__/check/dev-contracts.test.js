const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { describe, it } = require("node:test");
const { fill, fillReview, validate } = require("./helpers.js");

const SKILLS = path.resolve(__dirname, "../../../plugins/aidd-dev/skills");
const read = (skill, asset) => fs.readFileSync(path.join(SKILLS, skill, "assets", asset), "utf8");
const script = (skill, kind) => path.join(SKILLS, skill, `scripts/validate-${kind}.cjs`);

describe("review contract", () => {
  const validator = script("05-review", "review");
  const template = read("05-review", "review-template.md");
  const filled = fillReview(template);

  it("flags the raw template", () => {
    const { code, out } = validate(validator, "review.md", template);
    assert.equal(code, 1);
    assert.match(out, /REVIEW-01 (placeholder|comment) left/u);
  });

  it("accepts the filled template", () => {
    assert.deepEqual(validate(validator, "review.md", filled), { code: 0, out: "", err: "" });
  });

  for (const line of ["Diff", "Uncommitted changes", "Axes", "Verdict"]) {
    it(`flags a round without its ${line} line`, () => {
      const { code, out } = validate(validator, "review.md", filled.replace(new RegExp(`^- ${line}:.*\\n`, "mu"), ""));
      assert.equal(code, 1);
      assert.match(out, new RegExp(`REVIEW-02 round 1 has no "- ${line}:" line`, "u"));
    });
  }

  it("flags a verdict outside the three allowed", () => {
    const { code, out } = validate(validator, "review.md", filled.replace("- Verdict: approve", "- Verdict: maybe"));
    assert.equal(code, 1);
    assert.match(out, /REVIEW-02 round 1 "- Verdict:" must be/u);
  });

  it("flags a verdict that gives no reason", () => {
    const { code, out } = validate(validator, "review.md", filled.replace("- Verdict: approve, because x", "- Verdict: approve"));
    assert.equal(code, 1);
    assert.match(out, /REVIEW-02 round 1 "- Verdict:" must be/u);
  });

  it("names the round that lacks its verdict, not the first", () => {
    const second = filled.split("\n").slice(2).join("\n").replace("## Round 1", "## Round 2").replace(/^- Verdict:.*\n/mu, "");
    const { out } = validate(validator, "review.md", `${filled}\n${second}`);
    assert.match(out, /REVIEW-02 round 2 has no "- Verdict:" line/u);
    assert.doesNotMatch(out, /round 1/u);
  });

  for (const [what, from, to, line] of [
    ["a diff that ends on no sha", "origin/next...abc1234", "origin/next...HEAD", "Diff"],
    ["a diff with no base", "origin/next...abc1234", "abc1234", "Diff"],
    ["an uncommitted flag that is neither yes nor no", "Uncommitted changes: no", "Uncommitted changes: maybe", "Uncommitted changes"],
    ["an empty axes line", "Axes: x", "Axes: ", "Axes"],
  ]) {
    it(`flags ${what}`, () => {
      const { code, out } = validate(validator, "review.md", filled.replace(from, to));
      assert.equal(code, 1);
      assert.match(out, new RegExp(`REVIEW-02 round 1 "- ${line}:" must be`, "u"));
    });
  }

  it("accepts a round that keeps nothing the user accepted", () => {
    const without = filled.replace(/^### Accepted\n[\s\S]*?(?=^### )/mu, "");
    assert.notEqual(without, filled);
    assert.deepEqual(validate(validator, "review.md", without), { code: 0, out: "", err: "" });
  });

  it("accepts a round that gives its verdict", () => {
    const given = filled.replace("- Verdict: approve, because x", "- Verdict: changes-requested, because a finding is major");
    assert.deepEqual(validate(validator, "review.md", given), { code: 0, out: "", err: "" });
  });
});

describe("assert contract", () => {
  const validator = script("03-assert", "assert");
  const template = read("03-assert", "assert-template.md");
  const filled = fill(template)
    .replace("## Round x", "## Round 1")
    .replace("- Head: `x`", "- Head: `abc1234`")
    .replace("- Uncommitted changes: x", "- Uncommitted changes: no")
    .replace("- Verdict: x", "- Verdict: PASS")
    .replace("| x | x |", "| 0 | |");
  const exits = (cell) => filled.replace("| 0 | |", `| ${cell} | |`);

  it("flags the raw template", () => {
    const { code, out } = validate(validator, "assert.md", template);
    assert.equal(code, 1);
    assert.match(out, /ASSERT-01 (placeholder|comment) left/u);
  });

  it("accepts the filled template", () => {
    assert.deepEqual(validate(validator, "assert.md", filled), { code: 0, out: "", err: "" });
  });

  for (const line of ["Head", "Uncommitted changes", "Verdict"]) {
    it(`flags a round without its ${line} line`, () => {
      const { code, out } = validate(validator, "assert.md", filled.replace(new RegExp(`^- ${line}:.*\\n`, "mu"), ""));
      assert.equal(code, 1);
      assert.match(out, new RegExp(`ASSERT-02 round 1 has no "- ${line}:" line`, "u"));
    });
  }

  for (const [what, from, to, line] of [
    ["a head that is not a sha", "`abc1234`", "`nothex!`", "Head"],
    ["a head with no backticks", "`abc1234`", "abc1234", "Head"],
    ["an uncommitted flag that is neither yes nor no", "Uncommitted changes: no", "Uncommitted changes: maybe", "Uncommitted changes"],
    ["a verdict outside PASS and FAIL", "Verdict: PASS", "Verdict: banana", "Verdict"],
  ]) {
    it(`flags ${what}`, () => {
      const { code, out } = validate(validator, "assert.md", filled.replace(from, to));
      assert.equal(code, 1);
      assert.match(out, new RegExp(`ASSERT-02 round 1 "- ${line}:" must be`, "u"));
    });
  }

  it("names the round that lacks its head, not the first", () => {
    const second = filled.split("\n").slice(2).join("\n").replace("## Round 1", "## Round 2").replace(/^- Head:.*\n/mu, "");
    const { out } = validate(validator, "assert.md", `${filled}\n${second}`);
    assert.match(out, /ASSERT-02 round 2 has no "- Head:" line/u);
    assert.doesNotMatch(out, /round 1/u);
  });

  for (const cell of ["not run", "n/a", "not recorded", ""]) {
    it(`refuses a PASS whose check exits "${cell}"`, () => {
      const { code, out } = validate(validator, "assert.md", exits(cell));
      assert.equal(code, 1);
      assert.match(out, /ASSERT-02 round 1 says PASS but `x` has no exit code/u);
    });
  }

  for (const [what, given] of [
    ["a FAIL whose check did not run", exits("not run").replace("Verdict: PASS", "Verdict: FAIL")],
    ["a PASS that proves a planted fault turns its test red", exits("1")],
    ["a PASS that follows a round whose check did not run", `${exits("not run")}\n${filled.split("\n").slice(2).join("\n").replace("## Round 1", "## Round 2")}`],
  ]) {
    it(`accepts ${what}`, () => {
      assert.deepEqual(validate(validator, "assert.md", given), { code: 0, out: "", err: "" });
    });
  }

  it("accepts a failing round with a full sha", () => {
    const given = filled.replace("`abc1234`", `\`${"a".repeat(40)}\``).replace("Verdict: PASS", "Verdict: FAIL").replace("Uncommitted changes: no", "Uncommitted changes: yes");
    assert.deepEqual(validate(validator, "assert.md", given), { code: 0, out: "", err: "" });
  });
});

describe("audit contract", () => {
  const validator = script("04-audit", "audit");
  const template = read("04-audit", "audit-template.md");
  const filled = fill(template);

  it("flags the raw template", () => {
    const { code, out } = validate(validator, "2026_11_22_audit/report.md", template);
    assert.equal(code, 1);
    assert.match(out, /AUDIT-01 placeholder left/u);
  });

  it("accepts the filled template", () => {
    assert.deepEqual(validate(validator, "2026_11_22_audit/report.md", filled), { code: 0, out: "", err: "" });
  });
});
