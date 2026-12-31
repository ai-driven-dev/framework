#!/usr/bin/env node
/**
 * Gives each run of a `claude plugin eval --keep-temp` result the digest the other harnesses have,
 * then deletes the kept temp folders: the tool leaves a credential in them.
 * Usage: node scripts/eval/digest-runs.cjs <aggregate-result.json>
 */

const fs = require("node:fs");
const path = require("node:path");
const { digest, digestLine, lines } = require("./run.cjs");
const { normalizeTranscript } = require("./interactive.cjs");

const KEPT_TEMP = /^e-/u;

/** The kept temp folder of a trace at <temp>/out/trace.jsonl, or null for any other path. */
function tempOf(tracePath) {
  if (typeof tracePath !== "string" || path.basename(tracePath) !== "trace.jsonl") return null;
  const out = path.dirname(tracePath);
  const root = path.dirname(out);
  return path.basename(out) === "out" && KEPT_TEMP.test(path.basename(root)) ? root : null;
}

/** The tool seals the project folder (mode 000) and the temp root (read-only). */
function unseal(root) {
  fs.chmodSync(root, 0o700);
  fs.chmodSync(path.join(root, "sealed"), 0o700);
}

function digestOf(root, graders) {
  unseal(root);
  const trace = normalizeTranscript(lines(fs.readFileSync(path.join(root, "out", "trace.jsonl"), "utf8")));
  return digest(trace, path.join(root, "sealed", "home", "cwd"), graders);
}

/** Adds `digest` to each run of the result file, deletes its temp folder, logs the digest of each failed run. */
function digestRuns(file, log = console.log) {
  const result = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const c of result.cases ?? []) {
    for (const [arm, runs] of Object.entries(c.arms ?? {})) {
      runs.forEach((run, i) => {
        const root = tempOf(run.tracePath);
        if (!root) return;
        try {
          run.digest = digestOf(root, run.graders ?? []);
        } catch (e) {
          run.digest = { error: e.message };
        } finally {
          fs.rmSync(root, { recursive: true, force: true });
        }
        if (!run.passed) log(`FAIL ${c.name} ${arm}#${i + 1} ${run.digest.error ? `no digest: ${run.digest.error}` : digestLine(run.digest)}`);
      });
    }
  }
  fs.writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
}

module.exports = { digestRuns };

if (require.main === module) digestRuns(process.argv[2]);
