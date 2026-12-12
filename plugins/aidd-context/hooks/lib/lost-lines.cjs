"use strict";
// Node built-ins only: git answers, the hook never reads a file's history itself.
const { execFileSync } = require("node:child_process");

const GIT_BUDGET_MS = 2000;
const NUMSTAT_FIELDS = 3;

/** How many lines the bank lost against the last commit, renames apart; 0 outside git. */
function lostLines(root, dir) {
  let out;
  try {
    out = execFileSync("git", ["diff", "HEAD", "--numstat", "-M", "--", dir], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: GIT_BUDGET_MS });
  } catch {
    return 0;
  }
  return out
    .split("\n")
    .map((line) => line.split("\t"))
    .filter((fields) => fields.length >= NUMSTAT_FIELDS)
    .reduce((sum, fields) => sum + (Number(fields[1]) || 0), 0);
}

module.exports = { lostLines };
