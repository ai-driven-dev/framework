const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const engine = require("../../check/engine/engine.cjs");

const ENGINE = path.resolve(__dirname, "../../check/engine/engine.cjs");
const RUN = "process.exitCode = require(process.argv[1]).run(process.argv[2], process.argv.slice(3));";

/** The text without HTML comments, stripped until none is left: a nested opener cannot survive. */
function stripComments(text) {
  let previous;
  do {
    previous = text;
    text = text.replace(/<!--[\s\S]*?-->\n?/gu, "");
  } while (text !== previous);
  return text;
}

/** A template filled as a model fills it: comments and closing note dropped, each slot valued. */
function fill(template) {
  return stripComments(template)
    .replace(/^> Fill every.*\n?/mu, "")
    .replace(/\{\{[^}\n]*\}\}/gu, "x");
}

/** The review template filled as a reviewer fills its first round: the required round lines hold a real value. */
const fillReview = (template) =>
  fill(template)
    .replace("## Round x", "## Round 1")
    .replace("- Verdict: x, because x", "- Verdict: approve, because x")
    .replace("- Diff: `x...x`", "- Diff: `origin/next...abc1234`")
    .replace("- Uncommitted changes: x", "- Uncommitted changes: no");

/** The engine's CLI on a contract and its targets, as a process: exit status, stdout and stderr. */
function lint(contractFile, ...targets) {
  const run = spawnSync(process.execPath, ["-e", RUN, ENGINE, contractFile, ...targets], { encoding: "utf8" });
  return { status: run.status, out: run.stdout, err: run.stderr };
}

/** The engine's findings on one target, in process. */
const findings = (contractFile, target) => engine.check(engine.loadContract(contractFile), target);

/** Runs a validate-<kind>.cjs on one file in a scratch folder; returns exit code and stdout. */
function validate(script, name, text) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "contract-"));
  try {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    const run = spawnSync(process.execPath, [script, file], { encoding: "utf8" });
    return { code: run.status, out: run.stdout, err: run.stderr };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Runs a skill's writer on a request in a scratch project, then its validator on its output. */
function writeThenValidate(writer, validator, request, tools, produced) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "contract-writer-")));
  try {
    const input = path.join(dir, "request.json");
    fs.writeFileSync(input, JSON.stringify(request));
    const project = path.join(dir, "project");
    fs.mkdirSync(project);
    const written = spawnSync(process.execPath, [writer, "--project", project, "--tools", tools, "--input", input], { encoding: "utf8" });
    if (written.status !== 0) return { code: -1, out: written.stdout + written.stderr };
    const run = spawnSync(process.execPath, [validator, path.join(project, produced)], { encoding: "utf8" });
    return { code: run.status, out: run.stdout.split(project).join("") };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** A scratch folder, with `at` resolving a path in it and `write` creating a file there. */
function scratchRoot(prefix) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const at = (rel) => path.join(root, rel);
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(at(rel)), { recursive: true });
    fs.writeFileSync(at(rel), text);
  };
  return { root, at, write };
}

module.exports = { stripComments, fill, fillReview, validate, lint, findings, writeThenValidate, scratchRoot };
