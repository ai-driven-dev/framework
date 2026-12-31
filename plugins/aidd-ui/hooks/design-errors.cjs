#!/usr/bin/env node
"use strict";
// Holds a turn end once on the design-system errors the turn added, and shows the person an element
// validated or judged that no earlier turn proposed; returns its verdict to `run` of `lib/host.cjs`,
// each line a case of design-errors.messages.json. Node built-ins only.
const fs = require("node:fs");
const path = require("node:path");
// The engine first: the checks below need it loaded.
const { problemsOf, findingOf, isError } = require("./aidd-ui.cjs");
const { isReviewed, VALIDATED } = require("./lib/history.cjs");
const { fm, byId, verdictRows, REVIEW_KIND } = require("./lib/model.cjs");
const { load, relative, isUnder, UI_DIR } = require("./lib/project.cjs");
const { codeRoots } = require("./lib/code.cjs");
const { isShellWrite, located, quoted } = require("./lib/common-rules.cjs");
const host = require("./lib/host.cjs");
const { sessionOf, writeAtomic, sweepState } = require("./lib/hook-state.cjs");

const POST_TOOL_USE = "PostToolUse";
const SESSION_START = "SessionStart";
const STOP = "Stop";
// Only ENGINE_WRITES and an id-less `publish` write, flat or plugin install alike; the rest reads.
const ENGINE_RUN = /aidd-ui\.cjs["']?\s+(\w+)([^;&|\n]*)/g;
const ENGINE_WRITES = new Set(["tokens", "extract", "bump", "keep"]);
const PUBLISH_OPTIONS = /\s--breaking\b|\s--root\s+\S+/g;
const UI_FOLDER = /aidd_docs\/ui\//;
// The errors held at the session's start or the last turn's end, beside the turn's mark.
const BASELINE_SUFFIX = ".base";
// The state folder's name under the adapter's.
const PLUGIN = "aidd-ui";

/** Whether a project-relative file belongs to the design system or to its code. */
const isWatched = (project, file) => [UI_DIR, ...codeRoots(project)].some((prefix) => isUnder(file, prefix));
/** Whether a project-relative file is code: checks read its text only once the session wrote it. */
const isCode = (project, file) => codeRoots(project).some((prefix) => isUnder(file, prefix));

/** Whether a shell command runs a writing engine command: `publish` writes only without ids. */
function runsEngineWrite(command) {
  for (const [, name, args] of command.matchAll(ENGINE_RUN)) {
    if (ENGINE_WRITES.has(name) || (name === "publish" && args.replace(PUBLISH_OPTIONS, "").trim() === "")) return true;
  }
  return false;
}

/** Whether a shell command changes the design system or runs the engine where it writes. */
function marksTurn(command) {
  if (typeof command !== "string") return false;
  return runsEngineWrite(command) || (UI_FOLDER.test(command) && isShellWrite(command));
}

/** `<tmpdir>/aidd-hooks-<uid>/aidd-ui`, or null when either folder is not this user's alone. */
function stateFolder() {
  return host.hooksFolder(PLUGIN, true);
}

/** Null when the session cannot be told apart. */
function markFile(event) {
  const sessionId = sessionOf(event);
  if (sessionId === null) return null;
  const folder = stateFolder();
  return folder && path.join(folder, sessionId);
}

/** A link planted at the path only changes what the hook says, so it is read like the file. */
function readPairs(file) {
  try {
    return new Map(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch {
    return null;
  }
}

/** A rename replaces a link planted at the path instead of writing through it, on every system. */
function writePairs(file, pairs) {
  writeAtomic(file, JSON.stringify([...pairs]));
}

/** An error's identity across writes: its file, rule and excerpt, never its line, which moves. */
const keyOf = ({ file, rule, excerpt }) => JSON.stringify([file, rule, excerpt ?? ""]);
/** A changed line's identity: its file and its trimmed text. */
const lineKey = (file, line) => JSON.stringify([file, line]);

/** The errors beyond the baseline's counts, key by key: what nothing proves was there before. */
function newErrors(errors, baseline) {
  const left = new Map(baseline);
  return errors.filter((problem) => {
    const before = left.get(keyOf(problem)) ?? 0;
    left.set(keyOf(problem), before - 1);
    return before <= 0;
  });
}

const countKeys = (problems) => problems.reduce((counts, problem) => counts.set(keyOf(problem), (counts.get(keyOf(problem)) ?? 0) + 1), new Map());

/** The baseline: the errors the project held at the session's start or at the last turn's end. */
const readBaseline = (mark) => (mark ? readPairs(`${mark}${BASELINE_SUFFIX}`) : null);

/** A hook run costs what the session wrote, not the code's size: checks read no other text. */
const readCode = (baseline) => new Set([...(baseline ?? new Map()).keys()].map((key) => JSON.parse(key)).filter((key) => key.length === 1).map(([file]) => file));

/** The records a verdict validates: every element, wireframe, brand, system and journey. */
const verdicted = (project) => project.records.filter((record) => isReviewed(record) || fm(record).kind === "journey");
const PROPOSED = "proposed";

/** Says the baseline holds the statuses, even when the project had no record: one an older version left lacks it. */
const STATUSES_KNOWN = JSON.stringify(["", ""]);

/** Whether the last turn end held `record` proposed or validated: a baseline with no status, as an older version left, asks of none. */
function askedIn(baseline) {
  if (!baseline?.has(STATUSES_KNOWN)) return null;
  const stood = new Set([...baseline.keys()].map((key) => JSON.parse(key)).filter((key) => key.length === 2).map(([file]) => file));
  return { stood, asked: (record) => baseline.has(JSON.stringify([record.file, PROPOSED])) || baseline.has(JSON.stringify([record.file, VALIDATED])) };
}

/** A verdict answers a proposal. What the person is told: each element validated now, and each one a
 * review new this turn judges, that the last turn end held neither proposed nor validated. A rename,
 * a restore or a pull reads the same, so this informs and never holds the turn. */
function unaskedOf(project, baseline) {
  const before = askedIn(baseline);
  if (!before) return [];
  const index = byId(project);
  const validated = verdicted(project)
    .filter((record) => fm(record).status === VALIDATED && !before.asked(record))
    .map((record) => ({ case: "unasked", values: { file: record.file } }));
  const judged = reviewsOf(project)
    .filter((review) => !before.stood.has(review.file))
    .flatMap((review) => [...new Set(verdictRows([review]).map((row) => row.Screen))].map((id) => ({ review, record: index.get(id) })))
    .filter(({ record }) => record && !before.asked(record))
    .map(({ review, record }) => ({ case: "unasked-review", values: { file: review.file, id: fm(record).id } }));
  return [...validated, ...judged];
}

const reviewsOf = (project) => project.records.filter((record) => fm(record).kind === REVIEW_KIND);

/** The turn-end answer: held on the errors, each one named after the count line; the person alone is shown `unasked`. */
function holding(required, unasked) {
  if (!required.length) return unasked.length ? { kind: "inform", person: unasked } : undefined;
  const count = required.length === 1 ? { case: "one-error" } : { case: "errors", values: { count: required.length } };
  const errors = required.map((finding) => ({ case: "error", values: { where: located(finding), rule: finding.rule, excerpt: quoted(finding.excerpt), fix: finding.fix } }));
  return { kind: "continue", text: [count, ...errors], person: unasked };
}

/** Sets each element's status in `pairs`, the statuses `pairs` held before dropped. */
function withStatuses(pairs, project) {
  const kept = new Map([...pairs].filter(([key]) => JSON.parse(key).length !== 2));
  kept.set(STATUSES_KNOWN, 1);
  for (const record of [...verdicted(project), ...reviewsOf(project)]) kept.set(JSON.stringify([record.file, fm(record).status]), 1);
  return kept;
}

/** Leaves the baseline: the errors as they stand, each element's status, and the code files `scope` names. */
function leaveBaseline(mark, problems, scope, project) {
  if (!mark) return;
  const counts = countKeys(problems);
  for (const file of scope) counts.set(JSON.stringify([file]), 1);
  writePairs(`${mark}${BASELINE_SUFFIX}`, withStatuses(counts, project));
}

/** A text's lines, trimmed, the empty ones left out. */
const linesOf = (text) => (text ?? "").split(/\r?\n/u).map((line) => line.trim()).filter(Boolean);

/** An edit's strings can be line fragments; every place the file holds that text counts. */
function wholeLines(root, entry) {
  const { written, replaced } = entry;
  if (typeof written !== "string" || typeof replaced !== "string" || written === "") return entry;
  let text;
  try {
    text = fs.readFileSync(path.join(root, entry.file), "utf8");
  } catch {
    return entry;
  }
  const spans = new Map();
  for (let at = text.indexOf(written); at >= 0; at = text.indexOf(written, at + written.length)) {
    const start = at === 0 ? 0 : text.lastIndexOf("\n", at - 1) + 1;
    const end = text.indexOf("\n", at + written.length);
    spans.set(start, text.slice(start, end < 0 ? text.length : end));
  }
  if (!spans.size) return entry;
  const lines = [...spans.values()];
  return { ...entry, written: lines.join("\n"), replaced: lines.map((line) => line.split(written).join(replaced)).join("\n") };
}

/** A write that says nothing of what it replaced proves a line new only against a read baseline. */
function addToNet(net, { file, written, replaced }, known) {
  if (typeof written !== "string" || (typeof replaced !== "string" && !known)) return;
  for (const line of linesOf(written)) net.set(lineKey(file, line), (net.get(lineKey(file, line)) ?? 0) + 1);
  for (const line of linesOf(replaced)) net.set(lineKey(file, line), (net.get(lineKey(file, line)) ?? 0) - 1);
}

/** Null when the file cannot be read: its errors then say so, grouped. */
function touchedLines(file, changed) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
  const touched = new Set();
  for (const [index, line] of text.split(/\r?\n/u).entries()) if (changed.has(line.trim())) touched.add(index + 1);
  return touched;
}

function readTurn(mark) {
  const pairs = (mark && readPairs(mark)) ?? new Map();
  const net = new Map();
  const code = new Set();
  for (const [key, count] of pairs) {
    const [kind, rest] = [key[0], key.slice(1)];
    if (kind === "+") net.set(rest, count);
    else if (kind === "*") code.add(rest);
  }
  return { net, code };
}

function leaveTurn(mark, { net, code }) {
  if (mark) writePairs(mark, [...[...net].map(([key, count]) => [`+${key}`, count]), ...[...code].map((file) => [`*${file}`, 1])]);
}

/** Notes what a write changed, for Stop: its net lines and the code files the session read. */
function afterWrite(project, event) {
  const written = event.files
    .map((file) => ({ ...file, file: relative(project.root, path.resolve(project.root, file.path)) }))
    .filter(({ file }) => isWatched(project, file))
    .map((entry) => wholeLines(project.root, entry));
  if (event.files.length && !written.length) return undefined;
  const mark = markFile(event);
  const baseline = readBaseline(mark);
  const turn = readTurn(mark);
  const read = readCode(baseline);
  for (const entry of written) addToNet(turn.net, entry, baseline && (!isCode(project, entry.file) || read.has(entry.file)));
  for (const { file } of written) if (isCode(project, file)) turn.code.add(file);
  leaveTurn(mark, turn);
  return undefined;
}

/** The turn's mark, consumed so the next turn starts clean; null if nothing was written. */
function consumeMark(mark) {
  if (!mark || !fs.existsSync(mark)) return null;
  const turn = readTurn(mark);
  fs.rmSync(mark, { force: true });
  return turn;
}

/** The baseline takes the project's errors as they stand, so none is asked twice. */
function atStop(project, mark, turn) {
  const baseline = readBaseline(mark);
  project.scope = new Set([...readCode(baseline), ...turn.code]);
  const problems = problemsOf(project);
  const changed = new Map();
  for (const [key, count] of turn.net) {
    if (count <= 0) continue;
    const [file, line] = JSON.parse(key);
    changed.set(file, (changed.get(file) ?? new Set()).add(line));
  }
  const candidates = [];
  for (const [file, lines] of changed) {
    const touched = touchedLines(path.join(project.root, file), lines);
    if (!touched) continue;
    candidates.push(...problems.filter((problem) => problem.file === file && isError(problem) && touched.has(findingOf(problem).line)));
  }
  const required = (baseline ? newErrors(candidates, baseline) : candidates).map(findingOf);
  const unasked = unaskedOf(project, baseline);
  // A baseline it cannot write only asks the next turn again: the answer still goes.
  try {
    leaveBaseline(mark, problems, project.scope, project);
  } catch {}
  return holding(required, unasked);
}

/** A turn with no write the hook saw may still have validated through the shell: its statuses are
 * read, never its errors, and kept for the next turn. */
function atQuietStop(cwd, mark) {
  const baseline = readBaseline(mark);
  if (!baseline) return undefined;
  const project = load(cwd);
  if (project === null) return undefined;
  const unasked = unaskedOf(project, baseline);
  try {
    writePairs(`${mark}${BASELINE_SUFFIX}`, withStatuses(baseline, project));
  } catch {}
  return holding([], unasked);
}

/** The verdict on one host event: at Stop, the errors the turn added on the lines it wrote, and for the person what was validated or judged unasked. */
function verdictOf(event) {
  if (event.event === SESSION_START) {
    const folder = stateFolder();
    if (folder) sweepState(folder);
    // A resumed session keeps its baseline: a turn cut short before its Stop is still answered for.
    if (readBaseline(markFile(event))) return undefined;
    const project = load(event.cwd);
    // No design system yet holds no error and proposes nothing: an empty baseline says so.
    if (project === null) leaveBaseline(markFile(event), [], [], { records: [] });
    else leaveBaseline(markFile(event), problemsOf(Object.assign(project, { scope: new Set() })), [], project);
    return undefined;
  }
  // A shell command that only reads, and an ignored tool, do nothing: neither reads the project.
  if (event.event === POST_TOOL_USE && !event.files.length && !marksTurn(event.command)) return undefined;
  // Stop fires on every turn: one that wrote no watched file reads the records' statuses, never the errors.
  const mark = markFile(event);
  const turn = event.event === STOP ? consumeMark(mark) : null;
  if (event.event === STOP && turn === null) return atQuietStop(event.cwd, mark);
  const project = load(event.cwd);
  if (project === null) return undefined;
  if (event.event === POST_TOOL_USE) return afterWrite(project, event);
  return atStop(project, mark, turn);
}

if (require.main === module) host.run(verdictOf, () => require("./design-errors.messages.json"));
