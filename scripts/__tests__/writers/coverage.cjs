#!/usr/bin/env node
// Lists the lines of a generator script that no characterization scenario runs.
// Usage: node scripts/__tests__/writers/coverage.cjs <writer>
// Runs that writer's scenarios with V8 block coverage, then maps every never-run range back to its source lines.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { WRITERS, characterize } = require("./characterize.cjs");

const writer = process.argv[2];
if (!WRITERS[writer]) {
  process.stderr.write(`usage: coverage.cjs <${Object.keys(WRITERS).join("|")}>\n`);
  process.exit(2);
}
const coverageDir = fs.mkdtempSync(path.join(os.tmpdir(), "aidd-coverage-"));
process.env.NODE_V8_COVERAGE = coverageDir;
characterize(writer, require(`./${writer}.scenarios.cjs`));

const scriptName = path.basename(WRITERS[writer].script);
const source = fs.readFileSync(path.resolve(__dirname, "../../../plugins/aidd-context/skills", WRITERS[writer].skill, WRITERS[writer].script), "utf8");
// V8 lists a function's ranges outermost first, so painting them in order leaves each character the count of its innermost range.
const reached = new Uint8Array(source.length);
const runs = fs.readdirSync(coverageDir).map((file) => JSON.parse(fs.readFileSync(path.join(coverageDir, file), "utf8")));
for (const run of runs) {
  for (const entry of run.result.filter((item) => item.url.endsWith(`/${scriptName}`))) {
    const counts = new Int32Array(source.length).fill(-1);
    for (const fn of entry.functions) for (const range of fn.ranges) counts.fill(range.count, range.startOffset, range.endOffset);
    counts.forEach((count, offset) => { if (count > 0) reached[offset] = 1; });
  }
}
fs.rmSync(coverageDir, { recursive: true, force: true });
if (!runs.length) process.stdout.write("no coverage recorded\n");
// A line is missed when one of its non-blank characters was never reached in any run.
const missed = [];
let offset = 0;
source.split("\n").forEach((line, index) => {
  const unreached = [...line].some((character, column) => character.trim() && !reached[offset + column]);
  if (unreached && !/^\s*\/\//u.test(line)) missed.push(`${index + 1}: ${line.trim()}`);
  offset += line.length + 1;
});
for (const line of missed) process.stdout.write(`${line}\n`);
process.stdout.write(`${missed.length} uncovered lines\n`);
