"use strict";
// Generic validator: applies a contract.json to artifacts. Knows no kind; the contract names files, ops and messages.
// Output `path:line ID message "excerpt"`. Exit 0 clean, 1 findings, 2 usage or broken contract. Node built-ins only.
const fs = require("node:fs");
const path = require("node:path");
const { readText, frontmatter, proseLines } = require("./markdown.cjs");
const { ops, OPTIONS, readSchema, parseTemplate } = require("./ops.cjs");

const EXIT = { OK: 0, FINDINGS: 1, USAGE: 2 };
const TOP_KEYS = ["kind", "unit", "targets", "scope", "shell", "inherited", "marker", "watch", "rules"];
const RULE_KEYS = ["op", "in", "notIn", "why", "fix"];
const EXCERPT_LIMIT = 40;
const GLOBSTAR = "**";

class ContractError extends Error {}

/** A broken contract or an unreadable target is a usage error; anything else is a crash worth its stack. */
const isUsage = (error) => error instanceof ContractError || error.code === "ENOENT";

/** Glob with `*`, `**` and `{a,b}` as an anchored regex over a slash path. */
function globRegex(glob) {
  let out = "";
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (glob.startsWith(GLOBSTAR, i)) {
      // `**/` also matches no folder at all; the loop steps past the last character read
      const after = i + GLOBSTAR.length;
      const slash = glob[after] === "/";
      out += slash ? "(?:.*/)?" : ".*";
      i = slash ? after : after - 1;
    } else if (c === "*") out += "[^/]*";
    else if (c === "{") {
      const end = glob.indexOf("}", i);
      out += `(?:${glob.slice(i + 1, end).split(",").map((p) => p.replace(/[.+^$()|[\]\\]/gu, "\\$&")).join("|")})`;
      i = end;
    } else out += c.replace(/[.+^$()|[\]\\?]/gu, "\\$&");
  }
  return new RegExp(`^${out}$`, "u");
}

/** The folders above a slash path, nearest first, up to its root. */
function ancestors(rel) {
  const found = [];
  for (let dir = path.posix.dirname(rel); dir !== "." && dir !== "/"; dir = path.posix.dirname(dir)) found.push(dir);
  return found;
}

/** Whether a scope claims a slash path: one of its compiled globs matches the path or a folder above it. */
const claimedBy = (globs, rel) => [rel, ...ancestors(rel)].some((candidate) => globs.some((glob) => glob.test(candidate)));

const asList = (value) => (Array.isArray(value) ? value : value === undefined ? [] : [value]);

function templateNames(file) {
  const model = parseTemplate(file);
  const names = new Set(Object.keys(model.fm));
  const add = (nodes) => nodes.forEach((s) => (names.add(s.name), add(s.children)));
  add(model.sections);
  return names;
}

/** The contract, checked against its own schema; a broken contract stops the run instead of silencing a rule. */
function loadContract(file) {
  let contract;
  try {
    contract = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    throw new ContractError(`${file}: ${error.message}`);
  }
  const fail = (message) => {
    throw new ContractError(`${file}: ${message}`);
  };
  for (const key of Object.keys(contract)) if (!TOP_KEYS.includes(key)) fail(`unknown key ${key}`);
  if (contract.targets !== undefined && typeof contract.targets !== "string") fail("targets must be a glob string");
  if (contract.watch !== undefined && !(Array.isArray(contract.watch) && contract.watch.every((g) => typeof g === "string"))) fail("watch must be an array of glob strings");
  if (contract.scope !== undefined && !(Array.isArray(contract.scope) && contract.scope.every((g) => typeof g === "string" && g !== "" && !g.startsWith("/") && !/^[A-Za-z]:/u.test(g) && !g.includes("\\") && !g.split("/").includes("..")))) fail("scope must be an array of relative slash globs without ..");
  if (contract.shell !== undefined && typeof contract.shell !== "boolean") fail("shell must be true or false");
  if (contract.inherited !== undefined && typeof contract.inherited !== "boolean") fail("inherited must be true or false");
  if (typeof contract.kind !== "string") fail("kind is required");
  if (!["folder", "file"].includes(contract.unit)) fail("unit must be folder or file");
  if (contract.unit === "folder" && !contract.marker) fail("marker is required when unit is folder");
  const prefix = `${contract.kind.toUpperCase()}-`;
  for (const [id, rule] of Object.entries(contract.rules ?? {})) {
    if (!id.startsWith(prefix) || !/-\d{2}$/u.test(id)) fail(`rule id ${id} must look like ${prefix}NN`);
    if (!(rule.op in ops)) fail(`${id}: unknown op ${rule.op}`);
    for (const key of Object.keys(rule)) if (![...RULE_KEYS, ...OPTIONS[rule.op]].includes(key)) fail(`${id}: unknown key ${key} for op ${rule.op}`);
    for (const key of [...(contract.unit === "folder" ? ["in"] : []), ...(rule.op === "custom" ? ["check"] : []), "fix", ...(rule.op === "template" ? ["template"] : [])]) if (!rule[key] || (key === "fix" && typeof rule.fix === "object" && Object.keys(rule.fix).length === 0)) fail(`${id}: ${key} is required`);
    if (typeof rule.fix === "object" && rule.op !== "custom") fail(`${id}: fix must be a string`);
    if (typeof rule.fix === "object") for (const [name, message] of Object.entries(rule.fix)) if (typeof message !== "string" || message === "") fail(`${id}: fix ${name} must be a string`);
    if (rule.op === "max" && !["chars", "lines"].includes(rule.measure)) fail(`${id}: measure must be chars or lines`);
    if (rule.op === "json") {
      if (typeof rule.schema !== "string") fail(`${id}: schema is required`);
      try {
        readSchema(path.resolve(path.dirname(file), rule.schema));
      } catch (error) {
        fail(`${id}: ${error.message}`);
      }
    }
    const dir = path.dirname(file);
    const exists = (ref) => fs.existsSync(path.resolve(dir, ref)) || fail(`${id}: ${ref} does not exist`);
    if (rule.template) exists(rule.template);
    if (rule.op === "custom") exists(`custom/${rule.check}.cjs`);
    if (rule.extraKeys !== undefined) {
      if (!(Array.isArray(rule.extraKeys) && rule.extraKeys.every((k) => typeof k === "string"))) fail(`${id}: extraKeys must be a list of names`);
      for (const name of rule.extraKeys) if (templateNames(path.resolve(dir, rule.template)).has(name)) fail(`${id}: extraKeys ${name} is already in ${rule.template}`);
    }
    for (const name of rule.optional ?? []) if (!templateNames(path.resolve(dir, rule.template)).has(name)) fail(`${id}: optional ${name} is not in ${rule.template}`);
    try {
      if (rule.regex !== undefined) new RegExp(rule.regex, "u");
    } catch (error) {
      fail(`${id}: regex ${error.message}`);
    }
    rule.match = asList(rule.in ?? "**").map(globRegex);
    rule.skip = asList(rule.notIn).map(globRegex);
    if (rule.additionalFrontmatterIn !== undefined) {
      if (!Array.isArray(rule.additionalFrontmatterIn) || !rule.additionalFrontmatterIn.every((glob) => typeof glob === "string" && glob.length)) fail(`${id}: additionalFrontmatterIn must be an array of path globs`);
      rule.additionalFrontmatterMatches = rule.additionalFrontmatterIn.map(globRegex);
    }
  }
  contract.dir = path.dirname(file);
  return contract;
}

function walk(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));
}

/** The files of one artifact, each with the slash path rules match against. */
function unitFiles(contract, target) {
  if (contract.unit === "file") return { root: path.dirname(target), files: [path.basename(target)] };
  if (!fs.existsSync(path.join(target, contract.marker))) throw new ContractError(`${path.join(target, contract.marker)}: missing, write it first`);
  return { root: target, files: walk(target).map((full) => path.relative(target, full).split(path.sep).join("/")) };
}

function excerpt(text) {
  const flat = String(text).trim().replace(/\s+/gu, " ");
  return flat.length > EXCERPT_LIMIT ? `${flat.slice(0, EXCERPT_LIMIT - 1)}…` : flat;
}

const fill = (template, values) => template.replace(/\{(\w+)\}/gu, (whole, key) => (key in values ? values[key] : whole));

/** A custom check holds no message: its hit names the contract's own, by `case` when the rule's fix is an object. A built-in op words its own findings. */
function messageOf(id, rule, hit) {
  if (rule.op !== "custom") return hit.fix ?? rule.fix;
  const where = `${id}: check ${rule.check}`;
  if ("fix" in hit) throw new ContractError(`${where} returned its own fix, the message belongs in the contract`);
  if (typeof rule.fix === "string") {
    if (hit.case !== undefined) throw new ContractError(`${where} returned case ${hit.case}, but fix is one message`);
    return rule.fix;
  }
  if (hit.case === undefined) throw new ContractError(`${where} returned a finding without case, case is required for a fix object`);
  if (!Object.hasOwn(rule.fix, hit.case)) throw new ContractError(`${id}: unknown case ${hit.case} returned by check ${rule.check}`);
  return rule.fix[hit.case];
}

/** Findings of every rule on one artifact (a folder or a file). A hit may name its own `file`, relative to the artifact's folder (a file's directory). `project` is the folder an artifact names its paths from. */
function check(contract, target, project = process.cwd()) {
  const { root, files } = unitFiles(contract, target);
  const findings = [];
  const views = new Map();
  const view = (file) => {
    if (!views.has(file)) {
      const abs = path.join(root, file);
      const text = readText(abs);
      const fm = frontmatter(text);
      const prose = proseLines(text).map((line, index) => (index < fm.span ? "" : line));
      views.set(file, { file, abs, root, project, text, lines: text.split("\n"), prose, fm, files, view, contractDir: contract.dir, customDir: path.join(contract.dir, "custom") });
    }
    return views.get(file);
  };
  for (const file of files) {
    for (const [id, rule] of Object.entries(contract.rules ?? {})) {
      if (!rule.match.some((r) => r.test(file)) || rule.skip.some((r) => r.test(file))) continue;
      for (const hit of ops[rule.op](view(file), rule)) {
        findings.push({ file: hit.file ?? file, line: hit.line, id, message: fill(messageOf(id, rule, hit), hit.values ?? {}), excerpt: hit.offending === undefined ? undefined : excerpt(hit.offending) });
      }
    }
  }
  return findings
    .map((f) => ({ ...f, path: path.join(root, f.file) }))
    .sort((a, b) => a.path.localeCompare(b.path) || a.line - b.line || a.id.localeCompare(b.id));
}

const format = (f) => `${f.path}:${f.line} ${f.id} ${f.message}${f.excerpt === undefined ? "" : ` ${JSON.stringify(f.excerpt)}`}`;

/** CLI entry shared by every validate-<kind>.cjs. */
function run(contractFile, targets) {
  if (targets.length === 0) {
    process.stderr.write(`usage: validate-<kind>.cjs <artifact>...\n`);
    return EXIT.USAGE;
  }
  try {
    const contract = loadContract(contractFile);
    const findings = targets.flatMap((target) => check(contract, target));
    if (findings.length) process.stdout.write(`${findings.map(format).join("\n")}\n`);
    return findings.length ? EXIT.FINDINGS : EXIT.OK;
  } catch (error) {
    if (!isUsage(error)) throw error;
    process.stderr.write(`${error.message}\n`);
    return EXIT.USAGE;
  }
}

module.exports = { run, check, loadContract, format, globRegex, ancestors, claimedBy, ContractError, isUsage, TOP_KEYS, RULE_KEYS };
