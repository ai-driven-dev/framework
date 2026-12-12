"use strict";
// Each run of run.md names its head commit and what is left; the last run covers every task of the plan,
// or, with no plan.md, a change whose contract is the request in source.md, with no spec.md to plan from, holds at least one checked row.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { readText } = require("../../../lib/markdown.cjs");
const { readState } = require("./state.cjs");

const HEAD_LINE = /^- Head:\s*`([0-9a-f]{7,40})`\s*$/mu;
const LEFT_LINE = /^- Left:\s*\S/mu;
const RESULT_HEADER = /^\|\s*Task\s*\|\s*Validation\s*\|\s*Result\s*\|\s*$/u;
const SEPARATOR_ROW = /^\|[\s:|-]+\|$/u;
const FILE = "run.md";

function isCommit(root, sha) {
  if (spawnSync("git", ["-C", root, "rev-parse", "--git-dir"], { encoding: "utf8" }).status !== 0) return undefined;
  return spawnSync("git", ["-C", root, "cat-file", "-e", `${sha}^{commit}`]).status === 0;
}

function resultRows(block) {
  return block
    .split("\n")
    .filter((line) => line.startsWith("|") && !RESULT_HEADER.test(line) && !SEPARATOR_ROW.test(line))
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));
}

/** The findings of every run in run.md; `uncovered` names what the last run's rows leave out. */
function runFindings(root, uncovered) {
  const missing = { file: FILE, line: 1, case: "no-run" };
  if (!fs.existsSync(path.join(root, FILE))) return [missing];
  const text = readText(path.join(root, FILE));
  const starts = [...text.matchAll(/^## Run\b/gmu)].map((match) => text.slice(0, match.index).split("\n").length);
  if (!starts.length) return [missing];
  const blocks = text.split(/^(?=## Run\b)/mu).slice(1);
  const found = [];
  blocks.forEach((block, index) => {
    const say = (name, values = {}) => found.push({ file: FILE, line: starts[index], case: name, values: { run: index + 1, ...values } });
    const head = block.match(HEAD_LINE)?.[1];
    if (!head) say("head-missing");
    else if (isCommit(root, head) === false) say("head-unknown", { head });
    if (!resultRows(block).some((row) => row.every(Boolean))) say("table-missing");
    if (!LEFT_LINE.test(block)) say("left-missing");
  });
  const at = { file: FILE, line: starts.at(-1), run: blocks.length };
  return [...found, ...uncovered(resultRows(blocks.at(-1)), at)];
}

module.exports = (ctx) => {
  if (ctx.file === FILE) {
    // With a plan.md, its own rule judges run.md.
    if (fs.existsSync(path.join(ctx.root, "plan.md"))) return [];
    const built = (name) => fs.existsSync(path.join(ctx.root, name));
    if (!built("source.md") || built("spec.md")) return [{ file: FILE, line: 1, case: "no-plan" }];
    return runFindings(ctx.root, () => []);
  }
  const { planStatus, phases } = readState(ctx.root);
  if (planStatus !== "implemented") return [];
  return runFindings(ctx.root, (rows, at) => {
    const covered = new Set(rows.map((row) => row[0]));
    return phases
      .flatMap((phase) => phase.tasks)
      .filter((task) => !covered.has(task))
      .map((task) => ({ file: at.file, line: at.line, case: "task-uncovered", values: { run: at.run, task } }));
  });
};
