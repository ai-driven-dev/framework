#!/usr/bin/env node
"use strict";
// Usage: node scripts/check/run.cjs [--fix] [--update-baseline] [--root <dir>] [<file>...]

// A finding above its baseline exits 1, as does a stale entry.

// --update-baseline records a missing baseline, else only lowers counts and drops entries.

// Exit 2 is a usage or contract error.
const fs = require("node:fs");
const path = require("node:path");
const { readOrNull } = require("./read-or-null.cjs");
const { check, loadContract, format, ContractError, isUsage, globRegex } = require("./engine/engine.cjs");
const { sync, syncHooks, syncRuntime, describeRuntime, touchesRuntime, describeHook } = require("./engine/sync.cjs");

const BASELINE = "scripts/check/baseline.json";
const CONTRACTS = "scripts/check/contracts";
const SKILL_CONTRACTS = "plugins/*/skills/*/scripts/contract.json";

/** Paths under root matching a slash glob whose segments are literal or hold `*`. */
function expand(root, pattern) {
  let found = [root];
  for (const segment of pattern.split("/")) {
    const match = new RegExp(`^${segment.replace(/[.+?^${}()|[\]\\]/gu, "\\$&").replace(/\*/gu, "[^/]*")}$`, "u");
    found = found.flatMap((dir) => {
      if (!segment.includes("*")) return fs.existsSync(path.join(dir, segment)) ? [path.join(dir, segment)] : [];
      return fs.existsSync(dir) && fs.statSync(dir).isDirectory() ? fs.readdirSync(dir).sort().filter((n) => match.test(n)).map((n) => path.join(dir, n)) : [];
    });
  }
  return found;
}

const watches = (globs, given) => given.some((g) => (globs ?? []).some((glob) => globRegex(glob).test(g)));

const USAGE = "usage: run.cjs [--fix] [--update-baseline] [--root <dir>] [<file>...]";
const ENGINE_PATH = /^(scripts\/check\/engine\/|plugins\/[^/]+\/skills\/[^/]+\/(?:scripts|assets)\/|plugins\/[^/]+\/hooks\/(?:artifacts\.cjs|hooks\.json|lib\/contracts\/))/u;

function main(argv, { generators = require("./generators/index.cjs"), out = (text) => process.stdout.write(text) } = {}) {
  const at = argv.indexOf("--root");
  if (at >= 0 && !argv[at + 1]) throw new ContractError(USAGE);
  const root = at >= 0 ? path.resolve(argv[at + 1]) : path.resolve(__dirname, "..", "..");
  const update = argv.includes("--update-baseline");
  const fix = argv.includes("--fix");
  const given = argv.filter((a, i) => !a.startsWith("--") && (at < 0 || i !== at + 1)).map((a) => path.relative(root, path.resolve(root, a)).split(path.sep).join("/"));
  if (update && given.length) throw new ContractError(`--update-baseline takes no files. ${USAGE}`);
  const scoped = given.length > 0;
  const baselineFile = path.join(root, BASELINE);
  const recordedText = readOrNull(baselineFile, "utf8");
  const recorded = recordedText === null ? undefined : JSON.parse(recordedText);
  const rel = (file) => path.relative(root, file).split(path.sep).join("/");

  const findings = [];
  const checked = [];
  const files = [...(fs.existsSync(path.join(root, CONTRACTS)) ? fs.readdirSync(path.join(root, CONTRACTS)).sort().filter((n) => n.endsWith(".json")).map((n) => path.join(root, CONTRACTS, n)) : []), ...expand(root, SKILL_CONTRACTS)];
  for (const file of files) {
    const loaded = loadContract(file);
    const { targets } = loaded;
    if (!targets) continue;
    // a folder unit's targets may end in its marker, naming only the folders that hold it
    const held = loaded.unit === "folder" && targets.endsWith(`/${loaded.marker}`);
    const matched = expand(root, targets).map((found) => (held ? found.slice(0, -loaded.marker.length - 1) : found));
    if (matched.length === 0) throw new ContractError(`${targets}: matches no file`);
    for (const target of matched) {
      const owned = rel(target);
      if (scoped && !watches(loaded.watch, given) && !given.some((g) => (loaded.unit === "file" ? g === owned : g.startsWith(`${owned}/`)))) continue;
      checked.push(owned);
      for (const f of check(loaded, target)) findings.push({ ...f, key: `${rel(f.path)} ${f.id}`, text: format({ ...f, path: rel(f.path) }) });
    }
  }

  const counts = {};
  for (const f of findings) counts[f.key] = (counts[f.key] ?? 0) + 1;
  const baseline = recorded ?? {};
  const sorted = (entries) => Object.fromEntries(entries.sort(([x], [y]) => x.localeCompare(y)));
  if (update && recorded === undefined) {
    fs.mkdirSync(path.dirname(baselineFile), { recursive: true });
    fs.writeFileSync(baselineFile, `${JSON.stringify(sorted(Object.entries(counts)), null, 2)}\n`);
    out(`baseline recorded: ${findings.length} findings in ${Object.keys(counts).length} entries\n`);
    return 0;
  }
  const fresh = findings.filter((f) => counts[f.key] > (baseline[f.key] ?? 0)).map((f) => f.text);
  const inScope = (key) => {
    const file = key.slice(0, key.lastIndexOf(" "));
    return !scoped || given.includes(file) || checked.some((t) => file === t || file.startsWith(`${t}/`));
  };
  const gone = Object.entries(baseline)
    .filter(([key, count]) => inScope(key) && (counts[key] ?? 0) < count)
    .map(([key]) => `baseline entry no longer fires, run node scripts/check/run.cjs --update-baseline: ${key}`);
  const outdated = !scoped || given.some((g) => ENGINE_PATH.test(g));
  const stale = (outdated ? sync({ root }) : []).map((copy) => `${copy} differs from scripts/check/engine, run node scripts/check/engine/sync.cjs`);
  if (outdated) stale.push(...syncHooks({ root }).map(describeHook));
  if (!scoped || given.some(touchesRuntime)) stale.push(...syncRuntime({ root }).map(describeRuntime));
  for (const generator of generators) {
    if (scoped && !watches(generator.watch, given)) continue;
    for (const result of generator.run({ root, write: fix })) {
      if (result.problem) stale.push(result.problem);
      else if (!fix) stale.push(`${result} is stale, run node scripts/check/run.cjs --fix`);
    }
  }
  if (update) {
    const kept = Object.entries(baseline).map(([key, count]) => [key, Math.min(count, counts[key] ?? 0)]).filter(([, count]) => count > 0);
    fs.writeFileSync(baselineFile, `${JSON.stringify(sorted(kept), null, 2)}\n`);
    out(`baseline shrunk to ${kept.reduce((n, [, count]) => n + count, 0)} findings in ${kept.length} entries\n`);
    const open = [...fresh, ...stale];
    if (open.length) out(`${open.join("\n")}\n`);
    return open.length ? 1 : 0;
  }
  const lines = [...fresh, ...gone, ...stale];
  if (lines.length) out(`${lines.join("\n")}\n`);
  return lines.length ? 1 : 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    if (!isUsage(error)) throw error;
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}

module.exports = { main, expand };
