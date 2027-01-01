const assert = require("node:assert/strict");
const path = require("node:path");
const { describe, it, beforeEach, afterEach } = require("node:test");
const { fixLedger, PATHS, LIB, makeTmp, removeTmp, writeProject, engine, edit } = require("../fixtures/aidd-ui/project.js");

const { load } = require(path.join(LIB, "project.cjs"));
const records = require(path.join(LIB, "records.cjs"));
const design = require(path.join(LIB, "design.cjs"));
const history = require(path.join(LIB, "history.cjs"));
const { showcaseOf } = require(path.join(LIB, "showcase.cjs"));

const { BUTTON, HOME, ICON } = PATHS;
const PAGE = "https://www.figma.com/design/abc/Kit?node-id=12-34";
const FORM = "https://<address>@<version>";

let tmp;
const ledger = fixLedger();

beforeEach(() => {
  tmp = makeTmp("aidd-ui-design-");
  writeProject(tmp);
});

afterEach(() => removeTmp(tmp));

const version = (file) => load(tmp).records.find((record) => record.file === file).frontMatter.version;
/** Gives a record a `design` line. */
const link = (value, file = BUTTON) => edit(tmp, file, "status: ", `design: ${value}\nstatus: `);
const raise = (file, to) => edit(tmp, file, `version: ${version(file)}`, `version: ${to}`);
const problems = () => ledger.note(design.check(load(tmp))).map(({ file, severity, message }) => `${severity} ${file}: ${message}`);

describe("aidd-ui design link", () => {
  it("passes a project with none", () => {
    assert.deepEqual(problems(), []);
  });

  it("passes a page at the record's version, on a component and on a screen", () => {
    link(`${PAGE}@${version(BUTTON)}`);
    link(`http://localhost:6006/?path=/docs/home,a@${version(HOME)}`, HOME);
    assert.deepEqual(problems(), []);
  });

  it("warns of a page behind its record, never an error", () => {
    link(`${PAGE}@1`);
    raise(BUTTON, 3);
    assert.deepEqual(problems(), [`warning ${BUTTON}: design "${PAGE}" shows version 1, the record is at 3`]);
  });

  it("names a page ahead of its record", () => {
    link(`${PAGE}@9`);
    assert.deepEqual(problems(), [`error ${BUTTON}: design "${PAGE}@9": version 9 is ahead of version ${version(BUTTON)}`]);
  });

  it("names a page without a version, or with one that is no integer", () => {
    link(PAGE);
    assert.deepEqual(problems(), [`error ${BUTTON}: design "${PAGE}" lacks its version, @<version>`]);
    edit(tmp, BUTTON, PAGE, `${PAGE}@two`);
    assert.deepEqual(problems(), [`error ${BUTTON}: design "${PAGE}@two": version "two" must be an integer from 1`]);
  });

  it("refuses a list: a record has one page", () => {
    link(`[${PAGE}@1, ${PAGE}@1]`);
    assert.deepEqual(problems(), [`error ${BUTTON}: design "${PAGE}@1,${PAGE}@1" must be ${FORM}`]);
  });

  for (const value of ["javascript:alert(1)@1", "kit/button.fig@1", "https://@1"]) it(`refuses "${value}": no web address`, () => {
    link(value);
    assert.deepEqual(problems(), [`error ${BUTTON}: design "${value}" must be ${FORM}`]);
  });

  it("belongs to components and screens alone", () => {
    link(PAGE, ICON);
    assert.deepEqual(records.check(load(tmp)).map(({ file, message }) => `${file}: ${message}`), [`${ICON}: design is for components and screens, never an asset`]);
    assert.deepEqual(problems(), []);
  });

  it("never reopens a validation: linking a page changes no design", () => {
    const stale = () => history.check(load(tmp)).filter((problem) => problem.rule === history.STALE_VALIDATION);
    assert.deepEqual(stale(), []);
    link(`${PAGE}@1`);
    assert.deepEqual(stale(), []);
  });

  it("is read by validate", () => {
    link(`${PAGE}@9`);
    assert.match(engine("validate", tmp).stdout, / D1 /);
  });
});

describe("aidd-ui design link in the showcase", () => {
  const pageOf = (lang) => showcaseOf({ project: load(tmp), tokens: null, captures: new Set(), lang })["button.html"];
  const linksIn = (html) => [...html.matchAll(/<a class="design"[^>]*>[^<]*<\/a>/g)].map(([tag]) => tag);

  it("opens the page from the record's, in a new tab, in the page's language", () => {
    link(`https://example.com/?a=1&b="2"@${version(BUTTON)}`);
    const href = "https://example.com/?a=1&amp;b=&quot;2&quot;";
    assert.deepEqual(linksIn(pageOf("en")), [`<a class="design" href="${href}" target="_blank" rel="noopener noreferrer">Open the design</a>`]);
    assert.deepEqual(linksIn(pageOf("fr")), [`<a class="design" href="${href}" target="_blank" rel="noopener noreferrer">Ouvrir le design</a>`]);
  });

  it("says which version a page behind shows", () => {
    link(`${PAGE}@1`);
    raise(BUTTON, 3);
    assert.match(linksIn(pageOf("en"))[0], />Open the design, v1<\/a>/);
  });

  it("writes no link for a page it refuses, nor for a record with none", () => {
    assert.deepEqual(linksIn(pageOf("en")), []);
    link("javascript:alert(1)@1");
    assert.deepEqual(linksIn(pageOf("en")), []);
  });
});

const FIXES = [
  "D1 | design \"https://www.figma.com/design/abc/Kit?node-id=12-34@1,https://www.figma.com/design/abc/Kit?node-id=12-34@1\" must be https://<address>@<version> | \"https://www.figma.com/design/abc/Kit?node-id=12-34@1,https://www.figma.com/design/abc/Kit?node-id=12-34@1\" | write the link as https://<address>@<version>",
  "D1 | design \"https://@1\" must be https://<address>@<version> | \"https://@1\" | write the link as https://<address>@<version>",
  "D1 | design \"https://www.figma.com/design/abc/Kit?node-id=12-34\" lacks its version, @<version> | \"https://www.figma.com/design/abc/Kit?node-id=12-34\" | add @<version> to the link",
  "D1 | design \"https://www.figma.com/design/abc/Kit?node-id=12-34@9\": version 9 is ahead of version 1 | \"9\" | set the link's version to 1 or lower",
  "D1 | design \"https://www.figma.com/design/abc/Kit?node-id=12-34@two\": version \"two\" must be an integer from 1 | \"two\" | write the version as an integer from 1",
  "D1 | design \"javascript:alert(1)@1\" must be https://<address>@<version> | \"javascript:alert(1)@1\" | write the link as https://<address>@<version>",
  "D1 | design \"kit/button.fig@1\" must be https://<address>@<version> | \"kit/button.fig@1\" | write the link as https://<address>@<version>",
  "D2 | design \"https://www.figma.com/design/abc/Kit?node-id=12-34\" shows version 1, the record is at 3 | \"https://www.figma.com/design/abc/Kit?node-id=12-34\" | update the page, then set the link to its version",
];

describe("aidd-ui fixes of the design link", () => {
  it("pins the fix of every problem the cases above named", () => {
    assert.deepEqual(ledger.seen(), [...FIXES].sort());
  });
});
