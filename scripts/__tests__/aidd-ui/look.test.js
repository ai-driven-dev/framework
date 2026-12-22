const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { describe, it, beforeEach, afterEach } = require("node:test");
const { UI, ENGINE, makeTmp, removeTmp, filesUnder, writeProject } = require("../fixtures/aidd-ui/project.js");

const HOME = `${UI}/screens/home.html`;
const BUTTON = `${UI}/components/button.html`;

let tmp;
let bin;
let folders;

/** A browser that records its arguments, then writes the screenshot it was asked for; `slow` never answers in time. */
function fakeBrowser(name, slow = false) {
  const file = path.join(bin, name);
  const body = slow
    ? "setTimeout(() => {}, 60000);"
    : 'const shot = process.argv.find((arg) => arg.startsWith("--screenshot=")).slice(13); fs.appendFileSync(path.join(__dirname, "calls.log"), JSON.stringify(process.argv.slice(2)) + "\\n"); fs.writeFileSync(shot, "png");';
  fs.writeFileSync(file, `#!/usr/bin/env node\nconst fs = require("node:fs");\nconst path = require("node:path");\n${body}\n`, { mode: 0o755 });
  return file;
}

beforeEach(() => {
  tmp = makeTmp("aidd-ui-look-");
  bin = makeTmp("aidd-ui-look-bin-");
  folders = [];
  writeProject(tmp);
});

afterEach(() => {
  for (const each of [tmp, bin, ...folders]) removeTmp(each);
});

const look = (browser, ...args) => {
  const run = spawnSync(process.execPath, [ENGINE, "look", ...args, "--root", tmp], { encoding: "utf8", env: { ...process.env, CHROME_PATH: browser } });
  const out = run.status === 0 ? JSON.parse(run.stdout) : null;
  if (out) folders.push(...new Set(out.captures.map((each) => path.dirname(each.file))));
  return { code: run.status, out, err: run.stderr };
};
const calls = () => fs.readFileSync(path.join(bin, "calls.log"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
const snapshot = () => filesUnder(tmp).sort();

describe("look", () => {
  it("captures each page at the phone and the desktop width, one after the other, outside the project", () => {
    const before = snapshot();
    const { code, out, err } = look(fakeBrowser("chrome"), HOME, BUTTON);
    assert.equal(code, 0, err);
    assert.deepEqual(out.captures.map(({ page, width }) => [page, width]), [[HOME, 390], [HOME, 1280], [BUTTON, 390], [BUTTON, 1280]]);
    assert.deepEqual(out.failed, []);
    for (const { file } of out.captures) {
      assert.equal(fs.readFileSync(file, "utf8"), "png");
      assert.ok(file.startsWith(fs.realpathSync(os.tmpdir())) && !file.startsWith(fs.realpathSync(tmp)), file);
    }
    assert.deepEqual(snapshot(), before);
    assert.deepEqual(calls().map((args) => args.filter((arg) => !arg.startsWith("--screenshot="))), [390, 1280, 390, 1280].map((width, at) => ["--headless=new", "--hide-scrollbars", `--window-size=${width},1600`, `file://${path.join(fs.realpathSync(tmp), at < 2 ? HOME : BUTTON)}`]));
  });

  it("names a capture the browser did not give in time as failed, and goes on", () => {
    const started = Date.now();
    const { code, out } = look(fakeBrowser("slow", true), "--timeout", "1", HOME);
    assert.equal(code, 0);
    assert.ok(Date.now() - started < 20000, "the late browser was not killed");
    assert.deepEqual(out, { captures: [], failed: [{ page: HOME, width: 390 }, { page: HOME, width: 1280 }] });
  });

  it("refuses with no browser, and says to ask the person", () => {
    const { code, err } = look(path.join(bin, "none"), HOME);
    assert.equal(code, 2);
    assert.match(err, /no browser.*ask the person to open the page and say what looks wrong/);
  });

  it("refuses a page that is no HTML file inside the project", () => {
    const browser = fakeBrowser("chrome");
    fs.writeFileSync(path.join(bin, "outside.html"), "<p>outside</p>");
    for (const page of [`${UI}/screens/home.md`, `${UI}/screens/none.html`, path.relative(fs.realpathSync(tmp), path.join(fs.realpathSync(bin), "outside.html"))]) {
      const { code, err } = look(browser, page);
      assert.equal(code, 2, page);
      assert.match(err, /is no HTML page inside the project/);
    }
    assert.equal(fs.existsSync(path.join(bin, "calls.log")), false);
  });

  it("prints its usage with no page", () => {
    assert.equal(look(fakeBrowser("chrome")).code, 2);
  });
});
