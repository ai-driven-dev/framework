const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { fileURLToPath } = require("node:url");
const { describe, it, beforeEach, afterEach } = require("node:test");
const { UI, ENGINE, PATHS, makeTmp, removeTmp, filesUnder, writeProject, edit } = require("../fixtures/aidd-ui/project.js");

const CODE = "src/ui/HomePage.tsx#HomePage";
const STATES = ["default", "empty", "loading", "error"];
const PHONE = [390, 844];

let tmp;
let bin;
let scratch;

/** The head of a PNG file: its signature, then the size its IHDR chunk holds. */
function png([width, height]) {
  const head = Buffer.from("89504e470d0a1a0a0000000d494844520000000000000000", "hex");
  head.writeUInt32BE(width, 16);
  head.writeUInt32BE(height, 20);
  return head;
}

/** A browser that keeps its arguments and the page it was given, then writes the screenshot asked for. */
function fakeBrowser() {
  const file = path.join(bin, "chrome");
  const body = 'const args = process.argv.slice(2); fs.appendFileSync(path.join(__dirname, "calls.log"), JSON.stringify({ args, html: fs.readFileSync(fileURLToPath(fs.readFileSync(fileURLToPath(args.at(-1)), "utf8").match(/ src="([^"]+)"/)[1]), "utf8") }) + "\\n"); fs.writeFileSync(args.find((arg) => arg.startsWith("--screenshot=")).slice(13), "png");';
  fs.writeFileSync(file, `#!/usr/bin/env node\nconst fs = require("node:fs");\nconst path = require("node:path");\nconst { fileURLToPath } = require("node:url");\n${body}\n`, { mode: 0o755 });
  return file;
}

beforeEach(() => {
  tmp = makeTmp("aidd-ui-cmp-");
  bin = makeTmp("aidd-ui-cmp-bin-");
  scratch = makeTmp("aidd-ui-cmp-tmp-"); // the engine's temp folder: what it leaves is all here
  writeProject(tmp);
});

afterEach(() => {
  for (const each of [tmp, bin, scratch]) removeTmp(each);
});

const captureOf = (state, version = 1) => `${UI}/screens/home.${state}@${version}.png`;
const capture = (state, size = PHONE, version = 1) => fs.writeFileSync(path.join(tmp, captureOf(state, version)), png(size));
const compare = (browser, ...args) => {
  const run = spawnSync(process.execPath, [ENGINE, "compare", ...args, "--root", tmp], { encoding: "utf8", env: { ...process.env, TMPDIR: scratch, CHROME_PATH: browser } });
  return { code: run.status, out: run.status === 0 ? JSON.parse(run.stdout) : null, err: run.stderr };
};
const calls = () => fs.readFileSync(path.join(bin, "calls.log"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
const missingOf = (...states) => states.map((state) => ({ screen: "home", state, capture: captureOf(state) }));

/** The fake browser is a script the system runs by its first line, which Windows does not do. */
const posixOnly = { skip: process.platform === "win32" };

describe("compare", () => {
  it("draws the design of each captured state at its capture's size, outside the project, and names each state with no capture", posixOnly, () => {
    capture("default");
    capture("empty", [1280, 900]);
    const before = filesUnder(tmp).sort();
    const { code, out, err } = compare(fakeBrowser());
    assert.equal(code, 0, err);
    assert.deepEqual(out.pairs.map(({ design, ...pair }) => pair), ["default", "empty"].map((state) => ({ screen: "home", state, code: CODE, capture: captureOf(state) })));
    assert.deepEqual([out.missing, out.failed], [missingOf("loading", "error"), []]);
    for (const { design } of out.pairs) assert.ok(fs.existsSync(design) && design.startsWith(fs.realpathSync(scratch)), design);
    assert.deepEqual(filesUnder(tmp).sort(), before);
    assert.deepEqual(calls().map(({ args }) => args.find((arg) => arg.startsWith("--window-size="))), ["--window-size=390,844", "--window-size=1280,900"]);
  });

  it("draws one state alone, dressed by the tokens, its files read from the design's folder", posixOnly, () => {
    capture("empty");
    compare(fakeBrowser());
    const [{ html }] = calls();
    assert.match(html, /\[data-state\]:not\(\[data-state="empty"\]\)/);
    assert.match(html, /--color-action-default/);
    const base = html.match(/<base href="([^"]+)">/)[1];
    assert.equal(fileURLToPath(base), path.join(fs.realpathSync(tmp), UI, "screens", path.sep));
  });

  it("leaves in the temp folder only the designs drawn", posixOnly, () => {
    capture("default");
    const { out } = compare(fakeBrowser());
    const folder = path.dirname(out.pairs[0].design);
    assert.deepEqual(fs.readdirSync(scratch), [path.basename(folder)]);
    assert.deepEqual(fs.readdirSync(folder), [path.basename(out.pairs[0].design)]);
  });

  it("asks for no browser when no state has a capture", () => {
    const { code, out, err } = compare(path.join(bin, "none"));
    assert.equal(code, 0, err);
    assert.deepEqual(out, { pairs: [], missing: missingOf(...STATES), failed: [] });
    assert.deepEqual(fs.readdirSync(scratch), []);
  });

  it("leaves out a screen whose code is not at its version, its capture with it", () => {
    edit(tmp, PATHS.HOME, `code: ${CODE}@1`, `code: ${CODE}@0`);
    capture("default");
    assert.deepEqual(compare(path.join(bin, "none")).out, { pairs: [], missing: [], failed: [] });
  });

  it("names a capture that is no PNG as failed, and one the browser did not draw", posixOnly, () => {
    fs.writeFileSync(path.join(tmp, captureOf("default")), "not a picture");
    capture("empty");
    const { code, out } = compare(process.execPath);
    assert.equal(code, 0);
    assert.deepEqual(out.pairs, []);
    assert.deepEqual(out.failed, ["default", "empty"].map((state) => ({ screen: "home", state, capture: captureOf(state) })));
    assert.deepEqual(fs.readdirSync(scratch), []);
  });

  it("refuses with no browser when a state is to draw, and prints its usage on an argument it does not know", () => {
    capture("default");
    const { code, err } = compare(path.join(bin, "none"));
    assert.equal(code, 2);
    assert.match(err, /no browser/);
    assert.deepEqual(fs.readdirSync(scratch), []);
    assert.match(compare(bin, "extra").err, /^usage: node aidd-ui\.cjs compare/);
  });
});
