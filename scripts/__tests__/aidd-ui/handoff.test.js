const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { describe, it, beforeEach, afterEach } = require("node:test");
const { UI, PATHS, makeTmp, removeTmp, filesUnder, engine, edit, propose, writeProject } = require("../fixtures/aidd-ui/project.js");

const TASK = "aidd_docs/tasks/search";
const UI_FILE = `${TASK}/ui.md`;

let tmp;

beforeEach(() => {
  tmp = makeTmp("aidd-ui-handoff-");
  writeProject(tmp);
});

afterEach(() => removeTmp(tmp));

const handoff = (...args) => {
  const run = engine("handoff", ...args, "--root", tmp);
  return { code: run.status, out: run.stdout, err: run.stderr };
};
const read = (name) => fs.readFileSync(path.join(tmp, name), "utf8");
const exists = (name) => fs.existsSync(path.join(tmp, name));
const snapshot = () => filesUnder(tmp).map((file) => [file, fs.readFileSync(file, "utf8")]);

describe("handoff", () => {
  it("writes the task's ui.md: each screen, what its code must do, the components it uses and a capture per state", () => {
    edit(tmp, PATHS.HOME, "version: 1", "version: 2");
    const { code, out, err } = handoff(TASK, "home");
    assert.equal(code, 0, out + err);
    assert.deepEqual(JSON.parse(out), { written: UI_FILE, screens: ["home"] });
    assert.equal(
      read(UI_FILE),
      [
        "# UI",
        "",
        "Build each screen as its record and render show, reusing the components' code. A plan links each screen's record in the phase that builds it, and ends that phase with two tasks: set the record's `code` link to its version, then save each of its captures below. Load each state as its Load cell says, at a device scale of 1, with the project's test tools, else ask the person. Change nothing else in a record: a gap with the design goes back to the design.",
        "",
        `The app keeps its tokens in \`src/ui/tokens.css\`: give them the values of \`${UI}/tokens.css\` in the phase of the first screen.`,
        "",
        "| Screen | Version | Route | Code | Record |",
        "| --- | --- | --- | --- | --- |",
        `| home | 2 | / | update from 1: src/ui/HomePage.tsx#HomePage | ${UI}/screens/home.md |`,
        "",
        "| Component | Version | Code | Record |",
        "| --- | --- | --- | --- |",
        `| search-field | 1 | create | ${UI}/components/search-field.md |`,
        `| dialog | 1 | current: package:@radix-ui/react-dialog#Root | ${UI}/components/dialog.md |`,
        "",
        "| Screen | State | Capture | Load |",
        "| --- | --- | --- | --- |",
        `| home | default | ${UI}/screens/home.default@2.png | open / |`,
        `| home | empty | ${UI}/screens/home.empty@2.png | open / with no results |`,
        `| home | loading | ${UI}/screens/home.loading@2.png | open / with the search held |`,
        `| home | error | ${UI}/screens/home.error@2.png | open / with the search failing |`,
        "",
      ].join("\n")
    );
  });

  it("asks a project that names no code to name it once built, and only that one", () => {
    const ask = `\n\nOnce built, name in \`${UI}/system.md\` what it does not name yet: the folders of the app's UI in \`code-roots\`, and its token file, if it has one, in \`code-tokens\`.\n\n`;
    assert.equal(handoff(TASK, "home").code, 0);
    assert.ok(!read(UI_FILE).includes(ask));
    edit(tmp, PATHS.SYSTEM, "code-roots: [src/ui]", "code-roots: []");
    assert.equal(handoff(TASK, "home").code, 0);
    assert.ok(read(UI_FILE).includes(ask));
  });

  it("names the code's token files, to bring to the design's values", () => {
    const bring = `\n\nThe app keeps its tokens in \`src/ui/tokens.css\`: give them the values of \`${UI}/tokens.css\` in the phase of the first screen.\n\n`;
    assert.equal(handoff(TASK, "home").code, 0);
    assert.ok(read(UI_FILE).includes(bring));
    edit(tmp, PATHS.SYSTEM, "code-tokens: src/ui/tokens.css\n", "");
    assert.equal(handoff(TASK, "home").code, 0);
    assert.ok(!read(UI_FILE).includes("The app keeps its tokens"));
  });

  it("says a screen without code is to create", () => {
    edit(tmp, PATHS.HOME, "code: src/ui/HomePage.tsx#HomePage@1\n", "");
    assert.equal(handoff(TASK, "home").code, 0);
    assert.match(read(UI_FILE), /^\| home \| 1 \| \/ \| create \|/m);
  });

  it("leaves the Load cell empty for a state its screen says nothing of", () => {
    edit(tmp, PATHS.HOME, "version: 1", "version: 2");
    edit(tmp, PATHS.HOME, "- empty: open / with no results\n", "");
    assert.equal(handoff(TASK, "home").code, 0);
    assert.match(read(UI_FILE), /^\| home \| empty \| \S+ \|  \|$/m);
    assert.match(read(UI_FILE), /^\| home \| default \| \S+ \| open \/ \|$/m);
  });

  it("says a screen whose code is at its version is current, with no capture to save", () => {
    assert.equal(handoff(TASK, "home").code, 0);
    assert.match(read(UI_FILE), /^\| home \| 1 \| \/ \| current: src\/ui\/HomePage\.tsx#HomePage \|/m);
    assert.doesNotMatch(read(UI_FILE), /\.png/);
  });

  it("says a component whose design moved past its code is to update", () => {
    edit(tmp, PATHS.DIALOG, "version: 1", "version: 2");
    assert.equal(handoff(TASK, "home").code, 0);
    assert.match(read(UI_FILE), /^\| dialog \| 2 \| update from 1: package:@radix-ui\/react-dialog#Root \|/m);
  });

  it("says a component with no record is to create", () => {
    fs.rmSync(path.join(tmp, PATHS.DIALOG));
    assert.equal(handoff(TASK, "home").code, 0);
    assert.match(read(UI_FILE), /^\| dialog \|  \| create \|  \|$/m);
  });

  it("refuses a screen not validated, naming it, and writes nothing", () => {
    propose(tmp, PATHS.HOME);
    const before = snapshot();
    const { code, err } = handoff(TASK, "home");
    assert.equal(code, 2);
    assert.match(err, /"home" is not validated/);
    assert.deepEqual(snapshot(), before);
  });

  it("refuses an id that is no screen, and writes nothing", () => {
    const before = snapshot();
    const { code, err } = handoff(TASK, "button");
    assert.equal(code, 2);
    assert.match(err, /no screen "button"/);
    assert.deepEqual(snapshot(), before);
  });

  it("writes in any folder of the project, a task folder or not", () => {
    assert.equal(handoff("docs/features/search", "home").code, 0);
    assert.ok(exists("docs/features/search/ui.md"));
  });

  for (const folder of ["../elsewhere", "/tmp/elsewhere", "."]) {
    it(`refuses ${folder}, no folder inside the project, and writes nothing`, () => {
      const before = snapshot();
      const { code, err } = handoff(folder, "home");
      assert.equal(code, 2);
      assert.match(err, /no folder inside the project/);
      assert.deepEqual(snapshot(), before);
    });
  }

  it("writes the same bytes when run twice on the same records", () => {
    handoff(TASK, "home");
    const first = read(UI_FILE);
    handoff(TASK, "home");
    assert.equal(read(UI_FILE), first);
    assert.ok(exists(UI_FILE));
  });

  describe("over a ui.md already there", () => {
    const OTHER = `${UI}/screens/settings.md`;
    beforeEach(() => {
      fs.writeFileSync(path.join(tmp, OTHER), read(PATHS.HOME).replace("id: home", "id: settings"));
    });

    it("refuses when it lists a screen this call does not name, keeping its bytes", () => {
      assert.equal(handoff(TASK, "settings").code, 0);
      const before = snapshot();
      const { code, err } = handoff(TASK, "home");
      assert.equal(code, 2);
      assert.match(err, /already holds "settings"/);
      assert.deepEqual(snapshot(), before);
    });

    it("refuses when the call keeps only some of the screens it lists", () => {
      assert.equal(handoff(TASK, "home", "settings").code, 0);
      const { code, err } = handoff(TASK, "home");
      assert.equal(code, 2);
      assert.match(err, /already holds "settings"/);
    });

    it("rewrites it when the call names every screen it lists, after a bump", () => {
      assert.equal(handoff(TASK, "home", "settings").code, 0);
      edit(tmp, PATHS.HOME, "version: 1", "version: 2");
      assert.equal(handoff(TASK, "settings", "home").code, 0);
      assert.match(read(UI_FILE), /^\| home \| 2 \|/m);
    });

    it("writes beside another folder's ui.md", () => {
      assert.equal(handoff(TASK, "settings").code, 0);
      assert.equal(handoff("aidd_docs/tasks/other", "home").code, 0);
      assert.match(read(UI_FILE), /settings/);
    });
  });
});
