#!/usr/bin/env node
/** Profile and build files are look-alike literals: left out, with identifiers ignored. */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CLI_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PROFILES = join(CLI_ROOT, "src/contexts/tools/domain/behaviours");
const JSCPD = join(CLI_ROOT, "node_modules/jscpd/run-jscpd.js");

// jscpd splits --ignore-pattern on commas and has no multiline anchors: no comma, no `^`.
const IMPORT_DECLARATION = "import [^;]*;";

export const JSCPD_ARGS = [
  "--min-lines",
  "5",
  "--min-tokens",
  "40",
  "--ignore-identifiers",
  "--ignore-literals",
  "--ignore",
  // Measured: no block size separates profile literals from real copies (47 to 60 tokens).
  "**/*-build.model.ts,**/*.profile.ts",
  // With names erased, every profile's imports and `declareHooks(` call read the same.
  "--ignore-pattern",
  IMPORT_DECLARATION,
];

/** The list may only shrink: a new pair fails, and so does a pair whose count changed. */
export const BASELINE = [];

export function copiesBetweenProfiles(report) {
  const pairs = new Map();
  for (const duplicate of report.duplicates) {
    const [first, second] = [duplicate.firstFile.name, duplicate.secondFile.name]
      .map((name) => name.replace(/\\/g, "/"))
      .sort();
    if (first.split("/")[0] === second.split("/")[0]) continue;
    const pair = `${first} <> ${second}`;
    pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
  }
  return [...pairs].map(([pair, clones]) => `${pair} (${clones})`).sort();
}

export function scan(dir, launcher = JSCPD) {
  const out = mkdtempSync(join(tmpdir(), "aidd-profile-copies-"));
  try {
    const result = spawnSync(
      process.execPath,
      [launcher, dir, ...JSCPD_ARGS, "--reporters", "json", "--output", out, "--silent"],
      { cwd: dir, encoding: "utf8" }
    );
    if (result.status !== 0) {
      throw new Error(`jscpd did not run: ${result.error?.message ?? result.stderr}`);
    }
    return JSON.parse(readFileSync(join(out, "jscpd-report.json"), "utf8"));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

export function compare(current, baseline = BASELINE) {
  const base = new Set(baseline.map((entry) => `${entry.pair} (${entry.clones})`));
  const now = new Set(current);
  return {
    added: current.filter((entry) => !base.has(entry)),
    fixed: [...base].filter((entry) => !now.has(entry)),
  };
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { added, fixed } = compare(copiesBetweenProfiles(scan(PROFILES)));
  for (const entry of added) console.error(`copy between profiles: ${entry}`);
  for (const entry of fixed) console.error(`gone or changed, update BASELINE: ${entry}`);
  if (added.length > 0 || fixed.length > 0) process.exit(1);
  console.log("no copy between profiles beyond the baseline");
}
