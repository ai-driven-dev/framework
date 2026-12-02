const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { scanComments, measure, isMeasured, areaOf, compare, run } = require("../check-comments.js");

const SCRIPT = path.resolve(__dirname, "..", "check-comments.js");
const DATE = ["2000", "01", "01"].join("-");
const TICKET = ["ABC", "1234"].join("-");
const ISSUE = `#${"123"}`;
const DOCS = ["aidd", "docs/x.md"].join("_");

const texts = (source) => scanComments(source).map((one) => source.slice(one.start, one.end));

test("a slash pair inside a string is no comment", () => {
  assert.deepEqual(texts(`const a = "http://x.y"; const b = 'a//b'; // real`), ["// real"]);
});

test("a slash pair inside a template literal is no comment, a real one in its expression is", () => {
  assert.deepEqual(texts("const a = `x // y ${b /* c */} // z`;\n// real"), ["/* c */", "// real"]);
});

test("a nested template and a brace in an expression keep the template balanced", () => {
  assert.deepEqual(texts("const a = `${ {k: `${1}`}.k } // inside`; // real"), ["// real"]);
  assert.deepEqual(texts("const a = `${ {k: 1}.k /* c */ }`; // real"), ["/* c */", "// real"]);
});

test("a regex literal holding slashes or a class is no comment", () => {
  assert.deepEqual(texts("const a = /\\/\\/[/]x/g; // real"), ["// real"]);
  assert.deepEqual(texts("const a = x.replace(/https?:\\/\\//u, ''); // real"), ["// real"]);
  assert.deepEqual(texts("return /a\\/*b/.test(s); // real"), ["// real"]);
});

test("a division is not a regex", () => {
  assert.deepEqual(texts("const a = b / c; // one\nconst d = e / f; // two"), ["// one", "// two"]);
  assert.deepEqual(texts("const a = (b) / 2 / 3; // one"), ["// one"]);
});

test("a shebang and an escaped quote are skipped", () => {
  assert.deepEqual(texts("#!/usr/bin/env node\nconst a = 'it\\'s // no'; // real"), ["// real"]);
  assert.deepEqual(texts("#!/bin/sh // no\nconst a = 1; // real"), ["// real"]);
});

test("a one-line comment counts nothing", () => {
  assert.deepEqual(measure("// a\nconst a = 1;\n"), { extra: 0, refs: 0 });
});

test("a run of own-line slashes counts its lines beyond the first, blank slashes count for nothing", () => {
  assert.deepEqual(measure("// a\n// b\n//\n// c\nconst a = 1;\n").extra, 2);
});

test("two separate comments count nothing", () => {
  assert.deepEqual(measure("// a\nconst a = 1;\n// b\nconst b = 1;\n").extra, 0);
});

test("a trailing comment never joins the line after it", () => {
  assert.deepEqual(measure("const a = 1; // a\n// b\nconst b = 1;\n").extra, 0);
});

test("a block counts its lines beyond the first, a one-line block counts nothing", () => {
  assert.equal(measure("/**\n * a\n * b\n * c\n */\nconst a = 1;\n").extra, 2);
  assert.equal(measure("/** a */\nconst a = 1;\n").extra, 0);
});

test("a line wider than 100 counts one extra line per started hundred beyond the first", () => {
  const line = (width, indent = "") => `${indent}// ${"x".repeat(width - indent.length - 3)}\nconst a = 1;\n`;
  assert.equal(measure(line(100)).extra, 0);
  assert.equal(measure(line(101)).extra, 1);
  assert.equal(measure(line(200)).extra, 1);
  assert.equal(measure(line(250)).extra, 2);
  assert.equal(measure(line(100, "    ")).extra, 0);
  assert.equal(measure(line(101, "    ")).extra, 1);
});

test("width adds to the line count, in a run and in a block", () => {
  assert.equal(measure(`// a\n// ${"x".repeat(250)}\nconst a = 1;\n`).extra, 3);
  assert.equal(measure(`/**\n * a\n * ${"x".repeat(150)}\n */\nconst a = 1;\n`).extra, 2);
});

test("a trailing comment is measured by its own text, not the code before it", () => {
  assert.equal(measure(`const a = "${"x".repeat(150)}"; // short\n`).extra, 0);
});

test("a directive and a license header are not counted", () => {
  for (const directive of [
    "// eslint-disable-next-line x",
    "// @ts-expect-error",
    "// @ts-ignore",
    "// @ts-nocheck",
    "/* biome-ignore lint: x */",
    "// biome-ignore-all lint: x",
    "// Stryker disable next-line x",
    "// stryker disable next-line x",
    "// Stryker restore all",
    "// istanbul ignore next",
    "// c8 ignore next",
    "/* v8 ignore next */",
    "// @vitest-environment node",
    "// prettier-ignore",
    '/// <reference types="x" />',
  ]) {
    assert.deepEqual(measure(`${directive}\n// y\nconst a = 1;\n`), { extra: 0, refs: 0 }, directive);
  }
  assert.equal(measure("/*\n * Copyright X\n * MIT\n */\nconst a = 1;\n").extra, 0);
});

test("prose that merely starts like a directive is a comment", () => {
  for (const prose of ["// Stryker reuses the cache", "// V8 does it lazily", "// C8 is a", "// Biome-ignore is", "// !important: issue #42", "// eslint is slow", "// @ts-whatever"]) {
    assert.equal(measure(`${prose}\n// more\nconst a = 1;\n`).extra, 1, prose);
  }
  assert.equal(measure("// !important: issue #42\nconst a = 1;\n").refs, 1);
});

test("a directive exempts its own line, never the lines around it", () => {
  assert.equal(measure("// biome-ignore x: why\n// a\n// b\nconst a = 1;\n").extra, 1);
  assert.equal(measure("// a\n// @ts-ignore\n// b\nconst a = 1;\n").extra, 0);
});

test("a source in a tsx or jsx file is measured", () => {
  assert.equal(isMeasured("kanban/src/a.tsx"), true);
  assert.equal(isMeasured("kanban/src/a.jsx"), true);
});


test("an issue number, a ticket id, a date, a document path and a decision are references", () => {
  for (const comment of [
    `// fixes ${ISSUE}`,
    `// see ${TICKET}`,
    `// since ${DATE}`,
    "// shipped March 4",
    `// see ${DOCS}`,
    "// the decision of the team",
    "// see ADR-7",
    "// the owner's decision",
    "// https://github.com/o/r/pull/12",
  ]) {
    assert.equal(measure(`${comment}\nconst a = 1;\n`).refs, 1, comment);
  }
});

test("a hash colour, a ratio, a hash algorithm and an encoding are not references", () => {
  for (const comment of ["// #fff and #000000", "// 24/7 and 1/2", "// SHA-256 over UTF-8", "// the decision whether to retry", "// decided by the parser", "// rule REPO-04 and SKILL-06"]) {
    assert.equal(measure(`${comment}\nconst a = 1;\n`).refs, 0, comment);
  }
});

test("a reference counts once per comment, not per line", () => {
  assert.deepEqual(measure(`// a ${ISSUE}\n// b ${DATE}\nconst a = 1;\n`), { extra: 1, refs: 1 });
});

test("compare refuses growth and refuses a stale baseline, and holds when equal", () => {
  const counts = (extra, refs = 0) => new Map([["a.ts", { extra, refs }]]);
  assert.deepEqual(compare(counts(2), new Map([["a.ts", 1]])).map((one) => one.kind), ["growth"]);
  assert.deepEqual(compare(counts(2), new Map()).map((one) => one.kind), ["growth"]);
  assert.deepEqual(compare(counts(0, 1), new Map()).map((one) => one.kind), ["growth"]);
  assert.deepEqual(compare(new Map(), new Map([["a.ts", 1]])).map((one) => one.kind), ["stale"]);
  assert.deepEqual(compare(counts(1), new Map([["a.ts", 2]])).map((one) => one.kind), ["stale"]);
  assert.deepEqual(compare(counts(1, 1), new Map([["a.ts", 1], ["a.ts:refs", 1]])), []);
  assert.deepEqual(compare(counts(1), new Map([["other.ts", 1]])).map((one) => one.kind).sort(), ["growth", "stale"]);
});

test("the guard reads hand-written sources only", () => {
  for (const file of [
    "cli/src/a.ts",
    "cli/tests/a.test.ts",
    "cli/scripts/a.mjs",
    "scripts/a.js",
    "scripts/__tests__/a.test.js",
    "kanban/src/a.ts",
    "plugins/aidd-dev/hooks/spec.cjs",
    "plugins/aidd-telemetry/hooks/lib/git.cjs",
    "plugins/aidd-dev/skills/01-plan/scripts/validate-plan.cjs",
    "plugins/aidd-dev/skills/01-plan/scripts/custom/phases.cjs",
  ]) {
    assert.equal(isMeasured(file), true, file);
  }
  for (const file of [
    "cli/tests/fixtures/a.ts",
    "cli/tests/golden/a.js",
    "cli/dist/a.js",
    "cli/node_modules/x/a.js",
    "cli/src/a.json",
    "cli/assets/a.js",
    "docs/a.js",
    "plugins/aidd-dev/hooks/artifacts.cjs",
    "plugins/aidd-dev/hooks/lib/host.cjs",
    "plugins/aidd-dev/hooks/lib/contracts/plan/custom/phases.cjs",
    "plugins/aidd-dev/skills/01-plan/scripts/lib/engine.cjs",
    "plugins/aidd-dev/skills/01-plan/scripts/lib/ops.cjs",
    "plugins/aidd-ui/skills/01-journeys/scripts/aidd-ui/lib/css.cjs",
    "plugins/aidd-refine/skills/05-review-conversation/assets/report.js",
  ]) {
    assert.equal(isMeasured(file), false, file);
  }
});

test("each area owns its own baseline file", () => {
  assert.equal(areaOf("cli/src/contexts/tools/domain/a.ts"), "cli-src-contexts-tools");
  assert.equal(areaOf("cli/src/shared/a.ts"), "cli-src-shared");
  assert.equal(areaOf("cli/src/cli.ts"), "cli-src");
  assert.equal(areaOf("cli/tests/contexts/tools/a.test.ts"), "cli-tests-contexts-tools");
  assert.equal(areaOf("cli/scripts/a.mjs"), "cli-scripts");
  assert.equal(areaOf("scripts/__tests__/a.js"), "scripts");
  assert.equal(areaOf("kanban/src/domain/a.ts"), "kanban-src-domain");
  assert.equal(areaOf("plugins/aidd-dev/hooks/a.cjs"), "plugins-aidd-dev");
});

/** In-process git: under a hook GIT_DIR names the repository being committed, not the fixture. */
const hookGit = Object.entries(process.env).filter(([key]) => key.startsWith("GIT_"));
test.before(() => hookGit.forEach(([key]) => delete process.env[key]));
test.after(() => hookGit.forEach(([key, value]) => (process.env[key] = value)));

/** A hook runs with GIT_DIR set: left in, a fixture's git would act on the repository being committed. */
const withoutGitEnv = () => Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));

function repository(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "check-comments-"));
  const git = (...args) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: dir, env: withoutGitEnv() });
  git("init", "-q");
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  }
  git("add", "-A");
  return { dir, git };
}

const boot = (dir) => run(dir, { write: true, bootstrap: true });

const THREE = "// a\n// b\n// c\nconst a = 1;\n";
const TWO = "// a\n// b\nconst a = 1;\n";
const ONE = "// a\nconst a = 1;\n";

function withRepository(files, body) {
  const { dir, git } = repository(files);
  try {
    body(dir, git);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("a repository with no baseline is bootstrapped by --write, then holds", () => {
  withRepository({ "cli/src/a.ts": THREE }, (dir) => {
    assert.equal(run(dir).code, 1);
    assert.equal(boot(dir).code, 0);
    assert.match(fs.readFileSync(path.join(dir, "scripts/comment-baseline/cli-src.txt"), "utf8"), /cli\/src\/a\.ts 2/u);
    assert.equal(run(dir).code, 0);
  });
});

test("a comment added above the baseline is refused", () => {
  withRepository({ "cli/src/a.ts": THREE }, (dir) => {
    boot(dir);
    fs.writeFileSync(path.join(dir, "cli/src/a.ts"), `${THREE}// d\n// e\nconst b = 1;\n`);
    const result = run(dir);
    assert.equal(result.code, 1);
    assert.match(result.err, /cli\/src\/a\.ts : 3 comment line beyond the first \(baseline 2\)/u);
  });
});

test("a new file with comment lines is refused", () => {
  withRepository({ "cli/src/a.ts": TWO }, (dir) => {
    boot(dir);
    fs.writeFileSync(path.join(dir, "cli/src/b.ts"), THREE);
    assert.match(run(dir).err, /cli\/src\/b\.ts : 2 .*\(baseline 0\)/u);
  });
});

test("a baseline above the measure is refused as stale, and --write lowers it", () => {
  withRepository({ "cli/src/a.ts": THREE }, (dir) => {
    boot(dir);
    fs.writeFileSync(path.join(dir, "cli/src/a.ts"), "// a\n// b\nconst a = 1;\n");
    const stale = run(dir);
    assert.equal(stale.code, 1);
    assert.match(stale.err, /baseline 2 is stale, now 1/u);
    assert.equal(run(dir, { write: true }).code, 0);
    assert.match(fs.readFileSync(path.join(dir, "scripts/comment-baseline/cli-src.txt"), "utf8"), /cli\/src\/a\.ts 1/u);
    assert.equal(run(dir).code, 0);
  });
});

test("--write never raises a baseline", () => {
  withRepository({ "cli/src/a.ts": TWO }, (dir) => {
    boot(dir);
    fs.writeFileSync(path.join(dir, "cli/src/a.ts"), THREE);
    assert.equal(run(dir, { write: true }).code, 1);
    assert.match(fs.readFileSync(path.join(dir, "scripts/comment-baseline/cli-src.txt"), "utf8"), /cli\/src\/a\.ts 1\n/u);
  });
});

test("the command line exits non-zero on growth", () => {
  withRepository({ "cli/src/a.ts": TWO }, (dir) => {
    spawnSync("node", [SCRIPT, "--root", dir, "--write"], { env: withoutGitEnv() });
    fs.writeFileSync(path.join(dir, "cli/src/a.ts"), THREE);
    const result = spawnSync("node", [SCRIPT, "--root", dir], { env: withoutGitEnv(), encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /beyond the first/u);
  });
});

function commitAll(dir, git) {
  git("add", "-A");
  git("commit", "-q", "-m", "x");
}

test("a baseline is rebuilt from nothing only with --bootstrap", () => {
  withRepository({ "cli/src/a.ts": THREE }, (dir) => {
    assert.equal(run(dir, { write: true }).code, 1);
    assert.equal(fs.existsSync(path.join(dir, "scripts/comment-baseline")), false);
    assert.equal(boot(dir).code, 0);
    fs.rmSync(path.join(dir, "scripts/comment-baseline"), { recursive: true });
    assert.equal(run(dir, { write: true }).code, 1);
  });
});

test("a renamed file keeps its count: --write carries it, a plain run refuses", () => {
  withRepository({ "cli/src/a.ts": THREE, "cli/src/keep.ts": TWO }, (dir, git) => {
    boot(dir);
    commitAll(dir, git);
    git("mv", "cli/src/a.ts", "cli/src/b.ts");
    assert.equal(run(dir).code, 1);
    assert.equal(run(dir, { write: true }).code, 0);
    const baseline = fs.readFileSync(path.join(dir, "scripts/comment-baseline/cli-src.txt"), "utf8");
    assert.match(baseline, /cli\/src\/b\.ts 2\n/u);
    assert.doesNotMatch(baseline, /cli\/src\/a\.ts/u);
    assert.equal(run(dir).code, 0);
  });
});

test("a renamed file carries its reference count too", () => {
  const cited = `// see ${ISSUE}\nconst a = 1;\n`;
  withRepository({ "cli/src/a.ts": cited }, (dir, git) => {
    boot(dir);
    commitAll(dir, git);
    git("mv", "cli/src/a.ts", "cli/src/b.ts");
    assert.equal(run(dir, { write: true }).code, 0);
    assert.match(fs.readFileSync(path.join(dir, "scripts/comment-baseline/cli-src.txt"), "utf8"), /cli\/src\/b\.ts:refs 1\n/u);
    assert.equal(run(dir).code, 0);
  });
});

test("a rename into another area moves the count between baseline files", () => {
  withRepository({ "cli/src/a.ts": THREE }, (dir, git) => {
    boot(dir);
    commitAll(dir, git);
    fs.mkdirSync(path.join(dir, "cli/src/shared"), { recursive: true });
    git("mv", "cli/src/a.ts", "cli/src/shared/a.ts");
    assert.equal(run(dir, { write: true }).code, 0);
    assert.match(fs.readFileSync(path.join(dir, "scripts/comment-baseline/cli-src-shared.txt"), "utf8"), /cli\/src\/shared\/a\.ts 2/u);
    assert.equal(fs.existsSync(path.join(dir, "scripts/comment-baseline/cli-src.txt")), false);
  });
});

test("a rename carries the count and nothing more: growth with it is refused", () => {
  withRepository({ "cli/src/a.ts": THREE }, (dir, git) => {
    boot(dir);
    commitAll(dir, git);
    git("mv", "cli/src/a.ts", "cli/src/b.ts");
    fs.appendFileSync(path.join(dir, "cli/src/b.ts"), "// x\n// y\n// z\n");
    const result = run(dir, { write: true });
    assert.equal(result.code, 1);
    assert.match(result.err, /cli\/src\/b\.ts : 4 .*\(baseline 2\)/u);
  });
});

test("a copy is no rename: a new file with the same comments is refused", () => {
  withRepository({ "cli/src/a.ts": THREE }, (dir, git) => {
    boot(dir);
    commitAll(dir, git);
    fs.copyFileSync(path.join(dir, "cli/src/a.ts"), path.join(dir, "cli/src/b.ts"));
    git("add", "-A");
    assert.equal(run(dir, { write: true }).code, 1);
  });
});
