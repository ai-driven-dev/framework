// Runs a generator script on a scenario and records everything it observably does:
// exit code, stdout, stderr and the project tree after each step.
// The golden files in ./golden pin these records, so a refactor that changes one byte shows up.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const SKILLS = path.resolve(__dirname, "../../../plugins/aidd-context/skills");
const GOLDEN = path.join(__dirname, "golden");
const DIR_PLACEHOLDER = "<dir>";
// The JSON parser's own wording changes with the Node version; the golden keeps only that a reason follows.
const PARSE_REASON = /(Input must be readable JSON: )(?:[^"\\]|\\.)*/gu;

/** One generator: its skill folder and its script, run from an installed copy as a user's host would. */
const WRITERS = {
  command: { skill: "07-command-generate", script: "scripts/write-command.cjs" },
  agent: { skill: "06-agent-generate", script: "scripts/write-agent.cjs" },
  rule: { skill: "05-rule-generate", script: "scripts/write-rule.cjs" },
  hook: { skill: "08-hook-generate", script: "scripts/write-hook.cjs" },
  scaffold: { skill: "04-skill-generate", script: "scripts/scaffold-skill.cjs" },
};

/**
 * Lays out the project before the first step. Each entry maps a path under the project to
 * a string (a file), `{ content }`, `{ symlink: target }` or `{ dir: true }`; any of them may add a `mode`.
 */
function layOut(project, setup = {}) {
  for (const [relative, spec] of Object.entries(setup)) {
    const file = path.join(project, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (typeof spec === "string") fs.writeFileSync(file, spec);
    else if (spec.content !== undefined) fs.writeFileSync(file, spec.content);
    else if (spec.symlink) fs.symlinkSync(spec.symlink, file);
    else if (spec.dir) fs.mkdirSync(file, { recursive: true });
    if (typeof spec === "object" && spec.mode !== undefined) fs.chmodSync(file, spec.mode);
  }
}

/** Every entry under `root`, sorted: file contents, symlink targets and empty folders. */
function snapshotTree(root) {
  const tree = {};
  const walk = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
    if (!entries.length && dir !== root) tree[`${path.relative(root, dir)}/`] = "<empty dir>";
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const relative = path.relative(root, full).split(path.sep).join("/");
      if (entry.isSymbolicLink()) tree[relative] = `<symlink ${fs.readlinkSync(full)}>`;
      else if (entry.isDirectory()) walk(full);
      else tree[relative] = fs.readFileSync(full, "utf8");
    }
  };
  walk(root);
  return tree;
}

/** Restores write access so a scenario that locked a folder can still be cleaned up. */
function unlock(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) continue;
    fs.chmodSync(full, 0o755);
    if (entry.isDirectory()) unlock(full);
  }
}

/**
 * Runs the scenario's steps in one project and returns their records.
 * A step's `args` may name `$PROJECT` and `$INPUT`; `input` is written to `$INPUT` as JSON,
 * or verbatim when it is a string; `stdin` is piped to the script.
 */
function runScenario(writer, scenario) {
  const { skill, script } = WRITERS[writer];
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `aidd-characterize-${writer}-`)));
  const project = path.join(dir, "project");
  const installed = path.join(dir, "installed");
  const inputFile = path.join(dir, "input.json");
  try {
    fs.mkdirSync(project);
    fs.cpSync(path.join(SKILLS, skill), installed, { recursive: true });
    layOut(project, scenario.setup);
    const normalize = (text) => text.split(dir).join(DIR_PLACEHOLDER).replace(PARSE_REASON, "$1<reason>");
    return scenario.steps.map((step) => {
      if (step.input !== undefined) fs.writeFileSync(inputFile, typeof step.input === "string" ? step.input : JSON.stringify(step.input));
      const args = step.args.map((arg) => arg.replaceAll("$PROJECT", project).replaceAll("$INPUT", inputFile));
      const result = spawnSync(process.execPath, [path.join(installed, script), ...args], {
        cwd: dir,
        encoding: "utf8",
        env: { PATH: "", ...(process.env.NODE_V8_COVERAGE && { NODE_V8_COVERAGE: process.env.NODE_V8_COVERAGE }) },
        input: step.stdin,
      });
      if (step.after) layOut(project, step.after);
      // A locked folder is unlocked before reading, so a lock holds for one step only.
      unlock(project);
      return {
        args: step.args,
        exit: result.status,
        stdout: normalize(result.stdout),
        stderr: normalize(result.stderr),
        inputKept: step.input === undefined ? undefined : fs.existsSync(inputFile),
        tree: snapshotTree(project),
      };
    });
  } finally {
    unlock(dir);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Every scenario's records for one writer, keyed by scenario name. */
function characterize(writer, scenarios) {
  const names = new Set();
  const records = {};
  for (const scenario of scenarios) {
    if (names.has(scenario.name)) throw new Error(`Duplicate scenario name: ${scenario.name}`);
    names.add(scenario.name);
    records[scenario.name] = runScenario(writer, scenario);
  }
  return records;
}

const goldenPath = (writer) => path.join(GOLDEN, `${writer}.json`);
const serialize = (records) => `${JSON.stringify(records, null, 2)}\n`;

/**
 * Asserts that the writer's records match its golden file. One test file per writer, so the writers run in parallel.
 * Regenerate a golden only for an intended change: UPDATE_GOLDEN=1 node --test <its test file>.
 */
function testAgainstGolden(writer) {
  const assert = require("node:assert/strict");
  const { test } = require("node:test");
  // The goldens hold POSIX paths, modes and symlinks; Windows writes `\\` paths and ignores modes, and its writers stay covered by each generation test.
  const skip = process.platform === "win32" && "the goldens are recorded on POSIX";
  test(`${writer} writer matches its golden records`, { skip }, () => {
    const actual = serialize(characterize(writer, require(`./${writer}.scenarios.cjs`)));
    const file = goldenPath(writer);
    if (process.env.UPDATE_GOLDEN === "1") {
      fs.mkdirSync(GOLDEN, { recursive: true });
      fs.writeFileSync(file, actual);
      return;
    }
    assert.ok(fs.existsSync(file), `${file} is missing; run with UPDATE_GOLDEN=1 on the unchanged code first`);
    assert.equal(actual, fs.readFileSync(file, "utf8"));
  });
}

module.exports = { WRITERS, characterize, testAgainstGolden };
