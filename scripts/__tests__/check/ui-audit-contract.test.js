const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { describe, it } = require("node:test");
const { validate } = require("./helpers.js");

const SKILL = path.resolve(__dirname, "../../../plugins/aidd-ui/skills/08-audit");
const SCRIPT = path.join(SKILL, "scripts/validate-ui-audit.cjs");
const TEMPLATE = fs.readFileSync(path.join(SKILL, "assets/report-template.md"), "utf8");
const NAME = "run_ui-audit/report.md";

const ROW = "| major | judgment | src/ui/Home.tsx:12 | an icon button has no label | name it |";
const FILLED = TEMPLATE.replace(/<!--[\s\S]*?-->\n?/gu, "")
  .replace(/^\| \{\{.*\|$/mu, ROW)
  .replace(/\{\{[^}\n]*\}\}/gu, "x");
const withRow = (row) => FILLED.replace(ROW, row);

/** The ids the validator names for a report. */
const idsOf = (text) => [...validate(SCRIPT, NAME, text).out.matchAll(/ (UI-AUDIT-\d\d) /gu)].map((match) => match[1]);

describe("ui audit contract", () => {
  it("flags the raw template", () => {
    const { code, out } = validate(SCRIPT, NAME, TEMPLATE);
    assert.equal(code, 1);
    assert.match(out, /UI-AUDIT-01 placeholder left/u);
  });

  it("accepts a filled report", () => {
    assert.deepEqual(validate(SCRIPT, NAME, FILLED), { code: 0, out: "", err: "" });
  });

  it("accepts a report with no finding", () => {
    assert.deepEqual(validate(SCRIPT, NAME, FILLED.replace(`${ROW}\n`, "")), { code: 0, out: "", err: "" });
  });

  it("flags a finding with no known severity", () => {
    assert.deepEqual(idsOf(withRow(ROW.replace("major", "serious"))), ["UI-AUDIT-02"]);
  });

  it("flags a finding with no known source", () => {
    assert.deepEqual(idsOf(withRow(ROW.replace("judgment", "guess"))), ["UI-AUDIT-03"]);
  });

  it("flags a finding with no file and line", () => {
    assert.deepEqual(idsOf(withRow(ROW.replace("src/ui/Home.tsx:12", "src/ui/Home.tsx"))), ["UI-AUDIT-04"]);
  });
});
