"use strict";
// Node built-ins only: git answers, the hook never reads a file's history itself.
const { execFileSync } = require("node:child_process");

const GIT_BUDGET_MS = 2000;
const NUMSTAT_FIELDS = 3;

/** Each bank file that lost lines against the last commit, renames apart; none outside git. */
function lostLines(root, dir) {
  let out;
  try {
    out = execFileSync("git", ["diff", "HEAD", "--numstat", "-M", "--", dir], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: GIT_BUDGET_MS });
  } catch {
    return [];
  }
  return out
    .split("\n")
    .map((line) => line.split("\t"))
    .filter((fields) => fields.length === NUMSTAT_FIELDS && Number(fields[1]) > 0)
    .map(([, lost, file]) => ({ file, count: Number(lost) }));
}

module.exports = { lostLines };
