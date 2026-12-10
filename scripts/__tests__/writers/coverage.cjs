#!/usr/bin/env node
// Lists the lines of a generator skill's scripts that no characterization scenario runs.
// Usage: node scripts/__tests__/writers/coverage.cjs <writer>
// Runs that writer's scenarios with V8 block coverage, then maps every never-run range back to its source lines,
// for each script the runs loaded: the writer, its sibling modules and its lib/ copies.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { WRITERS, characterize } = require("./characterize.cjs");

const COMMENT_LINE = /^\s*\/\//u;
// characterize.cjs runs each writer from a copy of its skill in an `installed` folder.
const INSTALLED_SCRIPTS = "/installed/scripts/";

const writer = process.argv[2];
if (!WRITERS[writer]) {
  process.stderr.write(`usage: coverage.cjs <${Object.keys(WRITERS).join("|")}>\n`);
  process.exit(2);
}
const coverageDir = fs.mkdtempSync(path.join(os.tmpdir(), "aidd-coverage-"));
process.env.NODE_V8_COVERAGE = coverageDir;
characterize(writer, require(`./${writer}.scenarios.cjs`));
const runs = fs.readdirSync(coverageDir).map((file) => JSON.parse(fs.readFileSync(path.join(coverageDir, file), "utf8")));
fs.rmSync(coverageDir, { recursive: true, force: true });
if (!runs.length) process.stdout.write("no coverage recorded\n");

const scriptsDir = path.resolve(__dirname, "../../../plugins/aidd-context/skills", WRITERS[writer].skill, "scripts");
// The path under scripts/ of an installed script, or null for any other file the run loaded.
function scriptOf(url) {
  const at = url.lastIndexOf(INSTALLED_SCRIPTS);
  return at === -1 ? null : url.slice(at + INSTALLED_SCRIPTS.length);
}

// V8 lists a function's ranges outermost first, so painting them in order leaves each character the count of its innermost range.
const reached = new Map();
for (const run of runs) {
  for (const entry of run.result) {
    const script = scriptOf(entry.url);
    if (!script) continue;
    const source = fs.readFileSync(path.join(scriptsDir, script), "utf8");
    if (!reached.has(script)) reached.set(script, { source, hits: new Uint8Array(source.length) });
    const { hits } = reached.get(script);
    const counts = new Int32Array(source.length).fill(-1);
    for (const fn of entry.functions) for (const range of fn.ranges) counts.fill(range.count, range.startOffset, range.endOffset);
    counts.forEach((count, offset) => { if (count > 0) hits[offset] = 1; });
  }
}

// A line is missed when one of its non-blank characters was never reached in any run.
let total = 0;
for (const [script, { source, hits }] of [...reached].sort(([a], [b]) => (a < b ? -1 : 1))) {
  let offset = 0;
  source.split("\n").forEach((line, index) => {
    const unreached = [...line].some((character, column) => character.trim() && !hits[offset + column]);
    if (unreached && !COMMENT_LINE.test(line)) {
      process.stdout.write(`${script}:${index + 1}: ${line.trim()}\n`);
      total += 1;
    }
    offset += line.length + 1;
  });
}
process.stdout.write(`${total} uncovered lines\n`);
