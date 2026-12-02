#!/usr/bin/env node
"use strict";
// Usage: node scripts/check-comments.js [--write [--bootstrap]] [--root <dir>]
// A comment is one line, says only what the code cannot, and names no task, issue, document path, date or decision.
// --write lowers a stale baseline, and carries a renamed file's count to its new path.
// A rename is what git reports against HEAD, staged or not; any other raise is refused.
// --bootstrap, with --write, rebuilds the baseline and may raise it: a first run or a new metric.
// Two counts per file, each held by a baseline that only shrinks (scripts/comment-baseline/, one file per area so two cleanups never touch the same line):
//   `<file> N`       lines beyond the first of each comment (a `//` run or a block), plus one per started 100 columns of a line wider than 100
//   `<file>:refs N`  comments citing an issue or PR number, a ticket id, a date, a document path or a decision
// More than the baseline is growth and is refused; fewer is stale and is refused too: `--write` lowers it, and refuses to raise it.

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const LINE_WIDTH = 100;
const BASELINE_DIR = "scripts/comment-baseline";
const SOURCE = /\.(?:[cm]?js|[cm]?ts|jsx|tsx)$/u;
const MEASURED_ROOTS = ["cli/src/", "cli/tests/", "cli/scripts/", "scripts/", "kanban/src/"];
const MEASURED_PLUGIN = /^plugins\/[^/]+\/(?:.+\/)?(?:hooks|scripts)\//u;
const EXCLUDED = [
  /(?:^|\/)(?:node_modules|dist|fixtures|golden)\//u,
  /^plugins\/[^/]+\/hooks\/artifacts\.cjs$/u,
  /^plugins\/[^/]+\/hooks\/lib\/(?:host\.cjs|contracts\/)/u,
  /^plugins\/[^/]+\/skills\/[^/]+\/scripts\/lib\/(?:engine|ops|markdown)\.cjs$/u,
  /^plugins\/aidd-ui\/skills\/[^/]+\/scripts\/aidd-ui\//u,
];
const DIRECTIVE = [
  /^biome-ignore(?:-all|-start|-end)?(?:\s|$)/u,
  /^@ts-(?:expect-error|ignore|nocheck|check)(?:\s|$)/u,
  /^eslint-(?:disable|enable)(?:-next-line|-line)?(?:\s|$)/u,
  /^[Ss]tryker (?:disable|restore)\b/u,
  /^(?:istanbul|c8|v8) ignore\b/u,
  /^@vitest-environment\s/u,
  /^prettier-ignore(?:\s|$)/u,
];
const TRIPLE_SLASH = /^\/\/\/\s*<reference\s/u;
const LICENSE = /licen[sc]e|copyright/iu;
const MONTHS =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const NOT_A_TICKET = "UTF|SHA|ISO|RFC|AES|MD|TLS|TCP|UDP|HTTP|ES|X|CRC|CSS|HTML|JSON|NFC|NFD|NFKC|NFKD|BOM|POSIX|WIN|OAUTH";
const REFERENCES = [
  /(?<![\w&])#\d{1,5}\b/u,
  /github\.com\/[^\s/]+\/[^\s/]+\/(?:issues|pull)\/\d+/iu,
  new RegExp(`\\b(?!(?:${NOT_A_TICKET})-)[A-Z][A-Z0-9]{1,9}-\\d{3,}\\b`, "u"),
  /\b\d{4}-\d{2}-\d{2}\b/u,
  /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/u,
  new RegExp(`\\b(?:${MONTHS})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b|\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS})\\b`, "iu"),
  /\baidd_docs\b/iu,
  /\bdecision\s+(?:of|from|record)\b|\b(?:owner|maintainer)'?s\s+decision\b|\bADR[- ]?\d+\b|\bdecisions\/|\bdecisions\.md\b/iu,
];

const REGEX_PRECEDERS = new Set(["return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else", "yield", "await"]);
const isIdentChar = (char) => /[\w$]/u.test(char);

/** Comments of a JS or TS source as `{ start, end, block }`; a string, a template or a regex literal holds none. */
function scanComments(text) {
  const found = [];
  const braces = [];
  let i = text.startsWith("#!") ? text.indexOf("\n") : 0;
  if (i < 0) return found;
  let regexAllowed = true;
  let word = "";
  const endWord = () => {
    if (word) regexAllowed = REGEX_PRECEDERS.has(word);
    word = "";
  };
  const skipQuoted = (quote) => {
    i += 1;
    while (i < text.length && text[i] !== quote && text[i] !== "\n") i += text[i] === "\\" ? 2 : 1;
    i += 1;
  };
  const skipTemplateText = () => {
    while (i < text.length) {
      if (text[i] === "\\") i += 2;
      else if (text[i] === "`") return (i += 1), true;
      else if (text[i] === "$" && text[i + 1] === "{") return (i += 2), false;
      else i += 1;
    }
    return true;
  };
  const skipRegex = () => {
    let inClass = false;
    i += 1;
    while (i < text.length && text[i] !== "\n") {
      const char = text[i];
      if (char === "\\") i += 1;
      else if (char === "[") inClass = true;
      else if (char === "]") inClass = false;
      else if (char === "/" && !inClass) break;
      i += 1;
    }
    i += 1;
    while (i < text.length && isIdentChar(text[i])) i += 1;
  };
  while (i < text.length) {
    const char = text[i];
    if (isIdentChar(char)) {
      word += char;
      i += 1;
      continue;
    }
    endWord();
    if (/\s/u.test(char)) i += 1;
    else if (char === "/" && text[i + 1] === "/") {
      const end = text.indexOf("\n", i);
      found.push({ start: i, end: end < 0 ? text.length : end, block: false });
      i = end < 0 ? text.length : end;
    } else if (char === "/" && text[i + 1] === "*") {
      const close = text.indexOf("*/", i + 2);
      const end = close < 0 ? text.length : close + 2;
      found.push({ start: i, end, block: true });
      i = end;
    } else if (char === '"' || char === "'") {
      skipQuoted(char);
      regexAllowed = false;
    } else if (char === "`") {
      i += 1;
      if (skipTemplateText()) regexAllowed = false;
      else {
        braces.push(0);
        regexAllowed = true;
      }
    } else if (char === "/") {
      if (regexAllowed) {
        skipRegex();
        regexAllowed = false;
      } else {
        i += 1;
        regexAllowed = true;
      }
    } else {
      i += 1;
      if (char === "{" && braces.length) braces[braces.length - 1] += 1;
      if (char === "}" && braces.length) {
        if (braces[braces.length - 1] === 0) {
          braces.pop();
          if (skipTemplateText()) regexAllowed = false;
          else braces.push(0);
          continue;
        }
        braces[braces.length - 1] -= 1;
      }
      regexAllowed = char !== ")" && char !== "]" && char !== "}";
    }
  }
  return found;
}

/** Comments as `{ lines, refs }`: a run of own-line `//` is one comment, blank lines count for nothing, directives and the license header are dropped. */
function commentsOf(text) {
  const comments = [];
  let last = null;
  for (const one of scanComments(text)) {
    const raw = text.slice(one.start, one.end);
    const lines = (one.block
      ? raw.replace(/^\/\*+!?/u, "").replace(/\*+\/$/u, "").split("\n").map((line) => line.replace(/^\s*\*?\s?/u, "").trim())
      : [raw.replace(/^\/\/+/u, "").trim()]
    ).filter((line) => line !== "");
    const own = text.slice(text.lastIndexOf("\n", one.start - 1) + 1, one.start).trim() === "";
    const continues = last !== null && own && !one.block && last.run && /^\n[ \t]*$/u.test(text.slice(last.end, one.start));
    if (continues && lines.length === 0) last.end = one.end;
    if (lines.length === 0) continue;
    if (DIRECTIVE.some((rule) => rule.test(lines[0])) || TRIPLE_SLASH.test(raw)) continue;
    if (one.start === 0 && one.block && (raw.startsWith("/*!") || LICENSE.test(raw))) continue;
    if (continues) last.end = one.end;
    const physical = (own ? text.slice(text.lastIndexOf("\n", one.start - 1) + 1, one.end) : raw).split("\n");
    const wide = physical.reduce((total, line) => total + Math.max(0, Math.ceil(line.length / LINE_WIDTH) - 1), 0);
    if (continues) {
      last.lines.push(...lines);
      last.wide += wide;
      continue;
    }
    last = { lines, wide, end: one.end, run: own && !one.block };
    comments.push(last);
  }
  return comments.map(({ lines, wide }) => ({ lines, wide, refs: REFERENCES.some((rule) => rule.test(lines.join(" "))) }));
}

/** The two counts of one source. */
function measure(text) {
  let extra = 0;
  let refs = 0;
  for (const one of commentsOf(text)) {
    extra += one.lines.length - 1 + one.wide;
    if (one.refs) refs += 1;
  }
  return { extra, refs };
}

/** Whether the guard reads this repository-relative path. */
function isMeasured(file) {
  if (!SOURCE.test(file) || EXCLUDED.some((rule) => rule.test(file))) return false;
  return MEASURED_ROOTS.some((root) => file.startsWith(root)) || MEASURED_PLUGIN.test(file);
}

/** The area whose baseline file holds a source: its root, then the plugin or the first folder, one level deeper under a context. */
function areaOf(file) {
  const parts = file.split("/");
  if (parts[0] === "plugins") return `plugins-${parts[1]}`;
  if (parts[0] === "scripts") return "scripts";
  if (parts[0] === "kanban") return `kanban-${parts.slice(1, parts.length > 3 ? 3 : 2).join("-").replace(/\.[^.]+$/u, "")}`;
  const root = `${parts[0]}-${parts[1]}`;
  if (parts.length <= 3) return root;
  return parts[2] === "contexts" && parts.length > 4 ? `${root}-contexts-${parts[3]}` : `${root}-${parts[2]}`;
}

/** Measured file to counts, for every tracked source the guard reads and that holds something to count. */
function measureTree(root) {
  const listed = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
  const result = new Map();
  for (const file of listed.split("\0")) {
    if (!file || !isMeasured(file) || !fs.existsSync(path.join(root, file))) continue;
    const count = measure(fs.readFileSync(path.join(root, file), "utf8"));
    if (count.extra > 0 || count.refs > 0) result.set(file, count);
  }
  return result;
}

function flatten(measured) {
  const now = new Map();
  for (const [file, count] of measured) {
    if (count.extra > 0) now.set(file, count.extra);
    if (count.refs > 0) now.set(`${file}:refs`, count.refs);
  }
  return now;
}

/** One finding per key above the baseline (`growth`) or below it (`stale`). */
function compare(measured, baseline) {
  const now = flatten(measured);
  return [...new Set([...now.keys(), ...baseline.keys()])].sort().flatMap((key) => {
    const has = now.get(key) ?? 0;
    const allowed = baseline.get(key) ?? 0;
    const what = key.endsWith(":refs") ? "comment citing an issue, a date, a path or a decision" : "comment line beyond the first";
    if (has > allowed) return [{ kind: "growth", text: `${key} : ${has} ${what} (baseline ${allowed})` }];
    if (has < allowed) return [{ kind: "stale", text: `${key} : baseline ${allowed} is stale, now ${has}: lower it with --write` }];
    return [];
  });
}

function readBaseline(root) {
  const entries = new Map();
  const dir = path.join(root, BASELINE_DIR);
  if (!fs.existsSync(dir)) return entries;
  for (const name of fs.readdirSync(dir).sort()) {
    for (const line of fs.readFileSync(path.join(dir, name), "utf8").split("\n")) {
      const [key, count] = line.replace(/^#.*$/u, "").trim().split(/\s+/u);
      if (key && /^\d+$/u.test(count)) entries.set(key, Number(count));
    }
  }
  return entries;
}

function writeBaseline(root, measured) {
  const dir = path.join(root, BASELINE_DIR);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const areas = new Map();
  for (const [file, count] of [...measured].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const lines = areas.get(areaOf(file)) ?? [];
    if (count.extra > 0) lines.push(`${file} ${count.extra}`);
    if (count.refs > 0) lines.push(`${file}:refs ${count.refs}`);
    areas.set(areaOf(file), lines);
  }
  for (const [area, lines] of areas) {
    const head = "# `file N`: comment lines beyond the first; `file:refs N`: comments citing an issue, a date, a path or a decision.\n# Only shrinks: node scripts/check-comments.js refuses above and below, --write lowers.\n";
    fs.writeFileSync(path.join(dir, `${area}.txt`), `${head}${lines.join("\n")}\n`);
  }
}

/** Renamed tracked files, old path to new, as git sees the work tree against HEAD. */
function renames(root) {
  let listed = "";
  try {
    listed = execFileSync("git", ["diff", "HEAD", "-M", "--name-status", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
  } catch {
    return new Map();
  }
  const fields = listed.split("\0");
  const moved = new Map();
  for (let i = 0; i < fields.length; i += 1) {
    if (!fields[i].startsWith("R")) continue;
    moved.set(fields[i + 1], fields[i + 2]);
    i += 2;
  }
  return moved;
}

/** The baseline with each renamed file's keys moved to its new path. */
function carryRenames(baseline, moved) {
  const carried = new Map(baseline);
  for (const [from, to] of moved) {
    for (const suffix of ["", ":refs"]) {
      if (!carried.has(from + suffix)) continue;
      carried.set(to + suffix, carried.get(from + suffix));
      carried.delete(from + suffix);
    }
  }
  return carried;
}

/** Runs the guard on a repository; returns `{ code, out, err }`. */
function run(root, { write = false, bootstrap = false } = {}) {
  const measured = measureTree(root);
  const baseline = readBaseline(root);
  const findings = compare(measured, baseline);
  const writable = write ? compare(measured, carryRenames(baseline, renames(root))) : findings;
  const growth = writable.filter((one) => one.kind === "growth");
  if (write && (bootstrap || growth.length === 0)) {
    writeBaseline(root, measured);
    return { code: 0, out: `Comments: baseline written (${measured.size} files)\n`, err: "" };
  }
  if (findings.length === 0) return { code: 0, out: "Comments: OK (baseline respected)\n", err: "" };
  const lines = (write ? growth : findings).map((one) => `- ${one.text}`).join("\n");
  return {
    code: 1,
    out: "",
    err: `Comments outside the rule (one line, only what the code cannot say, no issue, date, path or decision):\n${lines}\n`,
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const at = args.indexOf("--root");
  const root = at >= 0 ? path.resolve(args[at + 1] ?? ".") : path.resolve(__dirname, "..");
  const { code, out, err } = run(root, { write: args.includes("--write"), bootstrap: args.includes("--bootstrap") });
  process.stdout.write(out);
  process.stderr.write(err);
  process.exitCode = code;
}

module.exports = { scanComments, commentsOf, measure, isMeasured, areaOf, compare, run };
