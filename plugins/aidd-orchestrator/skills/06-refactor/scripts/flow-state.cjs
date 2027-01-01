#!/usr/bin/env node
"use strict";
// Records a run of the flow holding this script in <task-folder>/flow.json (an `ended` run is at one of the graph's ends), refuses any outcome its root graph does not
// draw, and refuses a route on while a report that the routes taken declare is missing from the task folder, or a declared copy
// does not hold its original's text.
// The hold at a wait is advisory: nothing stops a model from running wait then answer in the same turn.
// One caller at a time: two concurrent commands can both read then both write, and one of them is lost.
const fs = require("node:fs");
const path = require("node:path");
const { SUCCESS_END, readRoot, readNodes, waitsOf, answerTarget, declaredReports, declaredCopies, stopsAt, stopOutcomes, incompleteness, routeHint, fill } = require("./custom/flow-graph.cjs");

const EXIT_REFUSED = 1;
const EXIT_USAGE = 2;
// A run enters a phase at most this many times, then has to take a stop outcome.
const MAX_PHASE_ENTRIES = 3;
// A finding can only come back after its repair, so its phase was entered once to find it and once again after the repair.
const ENTRIES_BEFORE_REPEAT = 2;
// The outcome of a finding that came back after its repair, so only a phase entered before can take it.
const REPEATED = "repeated";
const FLOW = path.resolve(__dirname, "..");
// A host may prefix the skill folder with its plugin, so a flow is known by its numbered name.
const FLOW_NAME = /\d{2}-[a-z0-9-]+$/u;
const STATE_FILE = "flow.json";
const AUTO_FLAG = "--auto";
const RUN_TEXTS = ["flow", "at", "mode"];
// A path the printed close command would not hold inside double quotes.
const UNQUOTABLE = /["$`]/u;
const JSON_INDENT = 2;
const MESSAGES = "messages.json";
const BRIEF = "assets/brief.md";
const ANSWERS = ["approved", "refused"];

class Refusal extends Error {}
class Misuse extends Error {}

/** The sentence named `name` in messages.json, its `{values}` filled in. */
function worded(name, values = {}) {
  const sentences = JSON.parse(fs.readFileSync(path.join(__dirname, MESSAGES), "utf8"));
  return fill(sentences[name], values);
}

const refuse = (name, values) => {
  throw new Refusal(worded(name, values));
};
const misuse = (name, values) => {
  throw new Misuse(worded(name, values));
};

function readFlowRoot() {
  const file = path.join(FLOW, "SKILL.md");
  const root = readRoot(fs.readFileSync(file, "utf8"));
  if (root.problem) refuse("flow-invalid", { file, problem: `line ${root.problem.line}: ${root.problem.case}` });
  if (!root.first) refuse("flow-no-route", { file });
  // Any end but the success one stops a run without proof, so a graph without it would never be gated.
  const [incomplete] = incompleteness(root);
  if (incomplete) refuse("flow-invalid", { file, problem: incomplete.case });
  return root;
}

const flowName = (folder) => folder.match(FLOW_NAME)?.[0] ?? folder;
const OWN = flowName(path.basename(FLOW));

const isRun = (run) => typeof run === "object" && run !== null && RUN_TEXTS.every((key) => typeof run[key] === "string") && Array.isArray(run.route);

function readRun(file) {
  if (!fs.existsSync(file)) return undefined;
  const run = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!isRun(run)) refuse("run-bad-state", { file });
  return run;
}
const writeRun = (file, run) => fs.writeFileSync(file, `${JSON.stringify(run, null, JSON_INDENT)}\n`);

/** The task's run, refused when another flow owns it: only that flow's runtime may move it. */
function ownRun(ctx) {
  const run = readRun(ctx.file);
  if (run && flowName(run.flow) !== OWN) refuse("run-foreign", { flow: run.flow, own: OWN });
  return run;
}

const phaseText = (root, phase) => {
  const file = root.files.get(phase);
  return file && fs.existsSync(path.join(FLOW, file)) ? fs.readFileSync(path.join(FLOW, file), "utf8") : undefined;
};

/** What to read and run on entering a phase, so a model sees each drawn call before acting, then how to close it. */
function phaseBrief(root, run, task) {
  const text = phaseText(root, run.at);
  if (text === undefined) return [];
  const file = root.files.get(run.at);
  const calls = readNodes(text).filter((node) => node.kind === "call");
  const read = calls.length ? [worded("phase-read-calls", { file, brief: path.join(FLOW, BRIEF) }), ...calls.map((node) => worded(run.mode === "auto" ? "phase-call-auto" : "phase-call", { call: node.value }))] : [worded("phase-read", { file })];
  // A turn ends at a wait, so an interactive run is told how to hold there before acting.
  const [wait] = run.mode === "interactive" ? waitsOf(text).all : [];
  const hold = wait ? [worded("phase-wait", { wait, script: __filename, task })] : [];
  // A long phase outlives the instruction that started it, so its brief ends with the command that leaves it.
  return [...read, ...hold, worded("phase-close", { script: __filename, task, route: routeHint([...root.routes.get(run.at).keys()]) })];
}

/** The steps since the run's last stop: a restart keeps the route for the caps, not for the reports. */
const sinceStop = (root, route) => route.slice(route.findLastIndex((step) => stopsAt(root, root.routes.get(step.phase)?.get(step.outcome))) + 1);

/** The phase files the run entered since its last start, this one included, read once each; a missing one cannot vouch for its reports. */
const visitedTexts = (root, run) =>
  [...new Set([...sinceStop(root, run.route).map((step) => step.phase), run.at])].map((phase) => phaseText(root, phase) ?? refuse("run-missing-action", { phase }));

const absent = (task, file) => !fs.existsSync(path.join(task, file));

/** The reports declared by the phases the run entered, this one included, that the task folder lacks. */
function missingReports(root, run, task) {
  return visitedTexts(root, run).flatMap(declaredReports).filter((report) => absent(task, report));
}

/** The declared copies, written, whose text lacks their original's, which is not empty. */
function unfaithfulCopies(root, run, task) {
  const read = (file) => fs.readFileSync(path.join(task, file), "utf8").replace(/\r\n/gu, "\n");
  const holds = ([original, copy]) => {
    const text = read(original).trim();
    return text !== "" && read(copy).includes(text);
  };
  return visitedTexts(root, run).flatMap(declaredCopies).filter((pair) => !pair.some((file) => absent(task, file)) && !holds(pair));
}

function start(ctx, args) {
  if (args.length > 1 || (args.length && args[0] !== AUTO_FLAG)) misuse("misuse-start");
  const mode = args.length ? "auto" : "interactive";
  const root = readFlowRoot();
  const found = ownRun(ctx);
  if (found && !root.ends.has(found.at)) {
    if (!root.routes.has(found.at)) refuse("run-lost-phase", { phase: found.at });
    // The flag a start forgot is taken while nothing is held, answered or routed: later, it would skip a wait the user was promised.
    const fresh = !found.route.length && !found.waiting && !found.answer;
    const run = fresh && mode === "auto" ? { ...found, mode } : found;
    if (run !== found) writeRun(ctx.file, run);
    return [worded("run-resumed", { phase: run.at, mode: run.mode }), ...phaseBrief(root, run, ctx.task)];
  }
  // A restart after a stop keeps the route, so the phase entry cap counts across attempts; a finished run leaves nothing to count.
  const run = { flow: OWN, mode, at: root.first, route: found && found.at !== SUCCESS_END ? found.route : [] };
  writeRun(ctx.file, run);
  return [worded("run-started", { phase: root.first }), ...phaseBrief(root, run, ctx.task)];
}

/** How often the run already entered `phase`: each entry but a current one ended with a step out of it. */
const entriesOf = (run, phase) => run.route.filter((step) => step.phase === phase).length + (run.at === phase ? 1 : 0);

function route(ctx, args) {
  const [outcome] = args;
  if (args.length !== 1) misuse("misuse-route");
  const root = readFlowRoot();
  const found = ownRun(ctx);
  if (!found) refuse("run-unstarted");
  const drawn = root.routes.get(found.at);
  if (!drawn) refuse("run-lost-phase", { phase: found.at });
  const next = drawn.get(outcome);
  if (next === undefined) refuse("run-unknown-outcome", { outcome, phase: found.at, outcomes: [...drawn.keys()].join(", ") });
  if (found.waiting) refuse("run-held", { wait: found.waiting });
  // Interactive, an outcome every path to which crosses a wait leaves only once the user approved there, or refused when the refusal leads to it; a stop, on any answer.
  const text = phaseText(root, found.at) ?? "";
  const answered = stopOutcomes(root, found.at).includes(outcome) ? found.answer !== undefined : found.answer === "approved";
  const [unanswered] = found.mode === "interactive" && !answered ? waitsOf(text, outcome).before : [];
  if (unanswered && !(found.answer === "refused" && answerTarget(text, unanswered, found.answer)?.id === outcome)) refuse("run-unanswered", { outcome, wait: unanswered });
  if (outcome === REPEATED && entriesOf(found, found.at) < ENTRIES_BEFORE_REPEAT) {
    const stops = stopOutcomes(root, found.at);
    refuse("run-unrepaired", { phase: found.at, hint: routeHint([...drawn.keys()].filter((name) => name !== REPEATED && !stops.includes(name))) });
  }
  if (!root.ends.has(next) && entriesOf(found, next) >= MAX_PHASE_ENTRIES) {
    refuse("run-capped", { phase: next, times: String(MAX_PHASE_ENTRIES), stop: routeHint(stopOutcomes(root, found.at)) });
  }
  // A route to a stopping end needs no proof.
  if (!stopsAt(root, next)) {
    const missing = missingReports(root, found, ctx.task);
    if (missing.length) refuse("run-missing-report", { outcome, reports: missing.join(", ") });
    const [unfaithful] = unfaithfulCopies(root, found, ctx.task);
    if (unfaithful) refuse("run-unfaithful-copy", { outcome, original: unfaithful[0], copy: unfaithful[1] });
  }
  const { answer: _answer, ...left } = found;
  // An end is the one place a hook cannot tell from a phase: it has no graph.
  const run = { ...left, at: next, route: [...found.route, { phase: found.at, outcome }], ...(root.ends.has(next) ? { ended: true } : {}) };
  writeRun(ctx.file, run);
  return [worded("run-routed", { outcome, phase: run.at }), ...(next === SUCCESS_END ? [worded("run-ended")] : []), ...phaseBrief(root, run, ctx.task)];
}

/** Holds the run at its phase's wait: the turn ends on its question, and no route leaves before the answer. */
function wait(ctx, args) {
  if (args.length) misuse("misuse-wait");
  const root = readFlowRoot();
  const found = ownRun(ctx) ?? refuse("run-unstarted");
  const [held] = waitsOf(phaseText(root, found.at) ?? "").all;
  if (!held) refuse("run-no-wait", { phase: found.at });
  writeRun(ctx.file, { ...found, waiting: held });
  return [worded("run-waiting", { wait: held, script: __filename, task: ctx.task })];
}

/** Records the user's answer at the held wait, then briefs the phase again: the answer starts a new turn. */
function answer(ctx, args) {
  const [given] = args;
  if (args.length !== 1 || !ANSWERS.includes(given)) misuse("misuse-answer");
  const root = readFlowRoot();
  const found = ownRun(ctx) ?? refuse("run-unstarted");
  if (!found.waiting) refuse("run-not-held");
  const { waiting, ...run } = found;
  writeRun(ctx.file, { ...run, answer: given });
  const answered = [worded("run-answered", { answer: given, wait: waiting })];
  // A refusal loops back to a step of the phase, or ends it with an outcome; a model that reads a loop as a route ends the run instead.
  if (given === "refused") {
    const target = answerTarget(phaseText(root, run.at) ?? "", waiting, given);
    const stops = stopOutcomes(root, run.at);
    if (target?.step) answered.push(worded("run-refused", { step: target.step }));
    else if (target) answered.push(worded("run-refused-end", { script: __filename, task: ctx.task, outcome: target.id }));
    if (stops.length) answered.push(worded("run-refused-drop", { script: __filename, task: ctx.task, stop: routeHint(stops) }));
  }
  return [...answered, ...phaseBrief(root, run, ctx.task)];
}

/** What the caller is told when a command cannot complete, never a stack trace. */
function refusalOf(error, file) {
  if (error instanceof Refusal) return error.message;
  if (error instanceof SyntaxError) return worded("run-bad-state", { file });
  return `${file}: ${error instanceof Error ? error.message : String(error)}`;
}

const COMMANDS = { start, route, wait, answer };

function main() {
  const [folder, name, ...args] = process.argv.slice(2);
  let file = folder;
  try {
    if (!folder || !name) misuse("misuse-arguments");
    // A relative path would be created wherever the model happens to stand, such as inside the skill.
    if (name === "start" && path.isAbsolute(folder) && !fs.existsSync(folder)) fs.mkdirSync(folder, { recursive: true });
    if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) misuse("misuse-folder", { folder });
    // A project root would make the task folder commit the whole tree.
    if (fs.existsSync(path.join(folder, ".git"))) misuse("misuse-root", { folder });
    if (!Object.hasOwn(COMMANDS, name)) misuse("misuse-command", { name });
    // The canonical path, so a task folder spelled in another case or by its Windows short name is still one task.
    const task = fs.realpathSync.native(folder);
    // A run recorded in the skill would be resumed by every project that uses it.
    if (`${task}${path.sep}`.startsWith(`${fs.realpathSync.native(FLOW)}${path.sep}`)) misuse("misuse-skill", { folder: task });
    if (UNQUOTABLE.test(task)) misuse("misuse-unquotable", { folder: task });
    const ctx = { task, file: path.join(task, STATE_FILE) };
    file = ctx.file;
    process.stdout.write(`${COMMANDS[name](ctx, args).join("\n")}\n`);
  } catch (error) {
    const usage = error instanceof Misuse;
    process.stderr.write(usage ? `${error.message}\n${worded("usage")}\n` : `${refusalOf(error, file)}\n`);
    process.exitCode = usage ? EXIT_USAGE : EXIT_REFUSED;
  }
}

if (require.main === module) main();
