const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { pathToFileURL } = require("node:url");
const { describe, it, beforeEach, afterEach } = require("node:test");
const { UI, ENGINE, makeTmp, removeTmp, filesUnder, writeProject } = require("../fixtures/aidd-ui/project.js");

const HOME = `${UI}/screens/home.html`;
const BUTTON = `${UI}/components/button.html`;

let tmp;
let bin;
let scratch;

/** A browser that records its arguments, then writes the screenshot it was asked for; `slow` never answers in time. */
function fakeBrowser(name, slow = false) {
  const file = path.join(bin, name);
  const body = slow
    ? "setTimeout(() => {}, 60000);"
    : 'const shot = process.argv.find((arg) => arg.startsWith("--screenshot=")).slice(13); const args = process.argv.slice(2); const shown = fs.readFileSync(require("node:url").fileURLToPath(args.at(-1)), "utf8"); fs.appendFileSync(path.join(__dirname, "calls.log"), JSON.stringify([...args.slice(0, -1), ...shown.match(/ src="([^"]+)" width="\\d+" height="\\d+"/).slice(1), shown.match(/ width="(\\d+)"/)[1]]) + "\\n"); const profile = process.argv.find((arg) => arg.startsWith("--user-data-dir=")).slice(16); fs.mkdirSync(profile, { recursive: true }); fs.writeFileSync(path.join(profile, "leftover"), "x"); fs.writeFileSync(shot, "png");';
  fs.writeFileSync(file, `#!/usr/bin/env node\nconst fs = require("node:fs");\nconst path = require("node:path");\n${body}\n`, { mode: 0o755 });
  return file;
}

beforeEach(() => {
  tmp = makeTmp("aidd-ui-lk-");
  bin = makeTmp("aidd-ui-lk-bin-");
  scratch = makeTmp("aidd-ui-lk-tmp-"); // the engine's temp folder: what it leaves is all here
  writeProject(tmp);
});

afterEach(() => {
  for (const each of [tmp, bin, scratch]) removeTmp(each);
});

const look = (browser, ...args) => lookWith({ CHROME_PATH: browser }, ...args);
const lookWith = (env, ...args) => {
  const run = spawnSync(process.execPath, [ENGINE, "look", ...args, "--root", tmp], { encoding: "utf8", env: { ...process.env, TMPDIR: scratch, ...env } });
  return { code: run.status, out: run.status === 0 ? JSON.parse(run.stdout) : null, err: run.stderr };
};
const left = () => fs.readdirSync(scratch);
const calls = () => fs.readFileSync(path.join(bin, "calls.log"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
const snapshot = () => filesUnder(tmp).sort();

/** The fake browser is a script the system runs by its first line, which Windows does not do. */
const posixOnly = { skip: process.platform === "win32" };

describe("look", () => {
  it("captures each page at the phone and the desktop width, one after the other, outside the project", posixOnly, () => {
    const before = snapshot();
    const { code, out, err } = look(fakeBrowser("chrome"), HOME, BUTTON);
    assert.equal(code, 0, err);
    assert.deepEqual(out.captures.map(({ page, width }) => [page, width]), [[HOME, 390], [HOME, 1280], [BUTTON, 390], [BUTTON, 1280]]);
    assert.deepEqual(out.failed, []);
    for (const { file } of out.captures) {
      assert.equal(fs.readFileSync(file, "utf8"), "png");
      assert.ok(file.startsWith(fs.realpathSync(scratch)) && !file.startsWith(fs.realpathSync(tmp)), file);
    }
    assert.deepEqual(snapshot(), before);
    assert.deepEqual(calls().map((args) => args.filter((arg) => !arg.startsWith("--screenshot=") && !arg.startsWith("--user-data-dir="))), [390, 1280, 390, 1280].map((width, at) => ["--headless=new", "--hide-scrollbars", `--window-size=${width},1600`, `file://${path.join(fs.realpathSync(tmp), at < 2 ? HOME : BUTTON)}`, String(width)]));
  });

  it("names a capture the browser did not give in time as failed, and goes on", posixOnly, () => {
    const started = Date.now();
    const { code, out } = look(fakeBrowser("slow", true), "--timeout", "1", HOME);
    assert.equal(code, 0);
    assert.ok(Date.now() - started < 20000, "the late browser was not killed");
    assert.deepEqual(out, { captures: [], failed: [{ page: HOME, width: 390 }, { page: HOME, width: 1280 }] });
    assert.deepEqual(left(), [], "a folder with no capture was left behind");
  });

  it("keeps the browser's leftovers in the capture folder, and removes them after the captures", posixOnly, () => {
    const { out } = look(fakeBrowser("chrome"), HOME);
    const [folder] = new Set(out.captures.map((each) => path.dirname(each.file)));
    assert.ok(calls().every((args) => args.includes(`--user-data-dir=${path.join(folder, "profile")}`)));
    assert.deepEqual(left(), [path.basename(folder)]);
    assert.deepEqual(fs.readdirSync(folder).sort(), out.captures.map((each) => path.basename(each.file)).sort());
  });

  it("builds the page URL from the path, so a #, ? or % in its name is part of the name", posixOnly, () => {
    const page = `${UI}/screens/a#b?c%20d.html`;
    fs.copyFileSync(path.join(tmp, HOME), path.join(tmp, page));
    const { code, out, err } = look(fakeBrowser("chrome"), page);
    assert.equal(code, 0, err);
    assert.equal(out.captures.length, 2);
    assert.ok(calls().every((args) => args.at(-2) === pathToFileURL(path.join(fs.realpathSync(tmp), page)).href), calls()[0].at(-2));
  });

  it("accepts an absolute path through a symlinked root", posixOnly, () => {
    const link = path.join(scratch, "link");
    fs.symlinkSync(tmp, link);
    const { code, out, err } = look(fakeBrowser("chrome"), path.join(link, HOME));
    assert.equal(code, 0, err);
    assert.equal(out.captures.length, 2);
  });

  it("refuses CHROME_PATH naming a folder, like a missing browser", () => {
    const { code, err } = look(bin, HOME);
    assert.equal(code, 2);
    assert.match(err, /no browser at CHROME_PATH/);
  });

  it("finds a browser on PATH, before any installed application", posixOnly, () => {
    fakeBrowser("chromium");
    const { code, out, err } = lookWith({ CHROME_PATH: "", PATH: [bin, path.dirname(process.execPath)].join(path.delimiter) }, HOME);
    assert.equal(code, 0, err);
    assert.equal(out.captures.length, 2);
    assert.equal(calls().length, 2);
  });

  it("refuses with no browser, and says to ask the person", () => {
    const { code, err } = look(path.join(bin, "none"), HOME);
    assert.equal(code, 2);
    assert.match(err, /no browser.*ask the person to open the page and say what looks wrong/);
  });

  it("refuses a page that is no HTML file under aidd_docs/ui, however it is reached", () => {
    const browser = fakeBrowser("chrome");
    fs.writeFileSync(path.join(bin, "outside.html"), "<p>outside</p>");
    fs.symlinkSync(path.join(bin, "outside.html"), path.join(tmp, UI, "screens", "link.html"));
    fs.mkdirSync(path.join(tmp, "src"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "src", "index.html"), "<p>app</p>");
    for (const page of [`${UI}/screens/home.md`, `${UI}/screens/none.html`, `${UI}/screens/link.html`, "src/index.html", path.relative(fs.realpathSync(tmp), path.join(fs.realpathSync(bin), "outside.html"))]) {
      const { code, err } = look(browser, page);
      assert.equal(code, 2, page);
      assert.match(err, /is no HTML page under aidd_docs\/ui\//);
    }
    assert.equal(fs.existsSync(path.join(bin, "calls.log")), false);
    assert.deepEqual(left(), []);
  });

  it("prints its usage with no page, or a timeout that is not above zero", () => {
    const browser = fakeBrowser("chrome");
    assert.equal(look(browser).code, 2);
    for (const timeout of ["0", "abc"]) assert.equal(look(browser, "--timeout", timeout, HOME).code, 2, timeout);
  });
});
