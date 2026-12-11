#!/usr/bin/env node
// @ts-check
"use strict";
// Records a run of the flow holding this script in <task-folder>/flow.json, refuses any outcome its root graph does not draw,
// and refuses an outcome while a report that a call on every path to it declares is missing from the task folder.
// One caller at a time: two concurrent commands can both read then both write, and one of them is lost.
const fs = require("node:fs");
const path = require("node:path");
const { SUCCESS_END, readRoot, stopsAt, stopOutcomes, stoplessPhases, routeHint, readCalls, requiredCalls, reportOf } = require("./custom/flow-graph.cjs");
const { fill, sentenceOf } = require("./lib/message.cjs");
const { OWNER, STATE_FILE, JSON_INDENT, repositoryOf, flowOf, readPointer, writePointer, dropPointer, writeJson, readRun } = require("./flow-run.cjs");

/**
 * @typedef {import("./flow-run.cjs").Mode} Mode
 * @typedef {import("./flow-run.cjs").Run} Run
 * @typedef {import("./flow-run.cjs").Pointer} Pointer
 * @typedef {import("./flow-run.cjs").Repository} Repository
 * @typedef {import("./custom/flow-graph.cjs").Root} Root
 * @typedef {import("./lib/message.cjs").Rule} Rule
 * @typedef {import("./lib/message.cjs").Hit} Hit
 * @typedef {{ task: string, file: string, repository?: Repository }} Context What a command knows of its run.
 * @typedef {{ call: string, report: string }} Missing A call node whose declared report the task folder lacks.
 * @typedef {{ case: string, values: Record<string, string> }} Line A sentence of the contract's messages and its values.
 */

const USAGE = "usage: flow-state.cjs <task-folder> start <auto|interactive> | route <outcome> | wait | next | show";
const EXIT_REFUSED = 1;
const EXIT_USAGE = 2;
/** @type {readonly Mode[]} */
const MODES = ["auto", "interactive"];
const INTERACTIVE = "interactive";
/** A run enters a phase at most this many times, then has to take a stop outcome. */
const MAX_PHASE_ENTRIES = 3;
const FLOW = path.resolve(__dirname, "..");
// The validator's contract travels beside the runtime under a name no contract discovery picks up, so a refusal reads as the validator words it.
const CONTRACT_COPY = "flow-contract.json";
const GRAPH_CHECK = "flow-graph";
const SUCCESS_CHECK = "success-end";
const STOP_CHECK = "phase-stop";
// A host may prefix the skill folder with its plugin, so a flow is known by its numbered name.
const FLOW_NAME = /\d{2}-[a-z0-9-]+$/u;

class Refusal extends Error {}
class Misuse extends Error {}

/** @param {string} message @returns {never} */
function refuse(message) {
  throw new Refusal(message);
}

/** @param {string} message @returns {never} */
function misuse(message) {
  throw new Misuse(message);
}

/** A finding of the custom check `check`, as the contract in `contractFile` words it. @param {string} contractFile @param {string} check @param {Hit} hit */
function sentenceOfCheck(contractFile, check, hit) {
  /** @type {{ rules: Record<string, Rule> }} */
  const contract = JSON.parse(fs.readFileSync(contractFile, "utf8"));
  const found = Object.entries(contract.rules).find(([, rule]) => rule.check === check);
  if (!found) throw new Error(`${contractFile} has no rule for the check ${check}`);
  return sentenceOf(found[0], found[1], hit);
}

/** A finding of the contract check named `check`, as the copy beside this runtime words it. @param {string} check @param {Hit} hit */
const sentence = (check, hit) => sentenceOfCheck(path.join(__dirname, CONTRACT_COPY), check, hit);

/** The run's own sentences, by case, as the contract copy beside this runtime words them. @returns {Record<string, string>} */
const messages = () => JSON.parse(fs.readFileSync(path.join(__dirname, CONTRACT_COPY), "utf8")).messages;

/** Each line as its case words it. @param {Line[]} lines */
function worded(lines) {
  const words = messages();
  return lines.map(({ case: name, values }) => fill(words[name], values));
}

/** @param {string} [flow] @returns {Root} */
function readFlowRoot(flow = FLOW) {
  const file = path.join(flow, "SKILL.md");
  if (!fs.existsSync(file)) refuse(`${file}: ${sentence(GRAPH_CHECK, { case: "missing-root" })}`);
  const root = readRoot(fs.readFileSync(file, "utf8"));
  if (root.problem) refuse(`${file}: line ${root.problem.line}: ${sentence(GRAPH_CHECK, root.problem)}`);
  if (!root.first) refuse(`${file}: no route from entry`);
  // Any end but the success one stops a run without proof, so a graph without it would never be gated.
  if (!root.ends.has(SUCCESS_END)) refuse(`${file}: ${sentence(SUCCESS_CHECK, { values: { end: SUCCESS_END } })}`);
  // A phase no outcome stops would hold the worktree with no way out but deleting flow.json.
  const [stopless] = stoplessPhases(root);
  if (stopless) refuse(`${file}: ${sentence(STOP_CHECK, { values: { phase: stopless } })}`);
  return root;
}

/** @param {string} folder */
function flowName(folder) {
  return folder.match(FLOW_NAME)?.[0] ?? folder;
}

/** This flow, by the numbered name its runs record. */
const OWN = flowName(path.basename(FLOW));

/** The task's run, refused when another flow owns it: only that flow's runtime may move it or its pointer. @param {Context} ctx */
function ownRun(ctx) {
  const run = readRun(ctx.file);
  if (run && flowName(run.flow) !== OWN) refuse(`this folder holds a run of ${run.flow}: give ${OWN} its own task folder`);
  return run;
}

/** The phase action's text, or undefined when the phase has none. @param {Root} root @param {string} phase */
function phaseText(root, phase) {
  const file = root.files.get(phase);
  return file && fs.existsSync(path.join(FLOW, file)) ? fs.readFileSync(path.join(FLOW, file), "utf8") : undefined;
}

/** A flow's runtime on a task, as a command the model can paste. @param {string} task @param {string} args @param {string} [flow] */
const command = (task, args, flow = FLOW) => `node "${path.join(flow, "scripts", path.basename(__filename))}" "${task}" ${args}`;

/** Whether the model may run `wait`: only an interactive run waits for the user, since every shipped wait sits behind its interactive edge. @param {Run} run */
const mayWait = (run) => run.mode === INTERACTIVE;

/** What to read and run on entering a phase, so a model sees each drawn call before acting. @param {Root} root @param {Run} run @param {string} task */
function phaseBrief(root, run, task) {
  const text = phaseText(root, run.at);
  if (text === undefined) return [];
  const file = root.files.get(run.at);
  const calls = readCalls(text);
  const read = calls.length ? [`Read ${file}, then run each of these calls on the route you take:`, ...calls.map((call) => `- ${call}`)] : [`Read ${file}.`];
  return mayWait(run) ? [...read, `Right before asking the user, run ${command(task, "wait")}.`] : read;
}

/** @param {Run} run @param {Root} root */
function hasEnded(run, root) {
  return root.ends.has(run.at);
}

/**
 * The reports the calls on every path to `outcome` declare and the task folder lacks. A route to a stopping end needs none.
 * @param {Root} root @param {Run} run @param {string} outcome @param {string} task @returns {Missing[]}
 */
function missingReports(root, run, outcome, task) {
  if (stopsAt(root, root.routes.get(run.at)?.get(outcome))) return [];
  const text = phaseText(root, run.at);
  return (text === undefined ? [] : requiredCalls(text, outcome)).flatMap((call) => {
    const report = reportOf(call);
    return report !== undefined && !fs.existsSync(path.join(task, report)) ? [{ call, report }] : [];
  });
}

/** The command words that stop a run at `phase`. @param {Root} root @param {string} phase */
const stopHint = (root, phase) => routeHint(stopOutcomes(root, phase));

/**
 * Why another task's run still holds the worktree, or undefined once it freed it: its task folder lost flow.json, or
 * its run ended. A run whose state or flow cannot be read still holds it: the turn-end hold would follow the wrong run.
 * @param {Pointer} pointer @returns {string | undefined}
 */
function heldBy(pointer) {
  const file = path.join(pointer.task, STATE_FILE);
  if (!fs.existsSync(file)) return undefined;
  const flow = flowOf(pointer, path.dirname(FLOW));
  try {
    const run = /** @type {Run} */ (readRun(file));
    const root = readFlowRoot(flow);
    if (hasEnded(run, root)) return undefined;
    return `${pointer.task} holds this worktree's open ${run.flow} run at ${run.at}: finish it, or stop it with ${command(pointer.task, stopHint(root, run.at), flow)}`;
  } catch {
    return `${pointer.task} holds this worktree's open run, which cannot be read here: finish it, or stop it with ${command(pointer.task, "route <an outcome that stops it>", flow)}`;
  }
}

/** Refuses while another task's open run holds the worktree. @param {Context} ctx */
function refuseIfHeld(ctx) {
  const pointer = ctx.repository && readPointer(ctx.repository);
  const held = pointer && pointer.task !== ctx.task ? heldBy(pointer) : undefined;
  if (held) refuse(held);
}

/** Points the worktree at this task's open run, so the turn-end hook finds it. @param {Context} ctx @param {Pick<Pointer, "waiting">} [state] */
function point(ctx, state = {}) {
  if (ctx.repository) writePointer(ctx.repository, { task: ctx.task, flow: FLOW, owner: OWNER, ...state });
}

/** Ends this task's wait for the user: any command of its run but `wait` means the user answered. @param {Context} ctx */
function resume(ctx) {
  const pointer = ctx.repository && readPointer(ctx.repository);
  if (pointer?.task === ctx.task && pointer.waiting) point(ctx);
}

/** The run's place at `phase`, with the outcomes that stop it from there. @param {Root} root @param {string} phase */
const placedAt = (root, phase) => ({ at: phase, stops: stopOutcomes(root, phase) });

/** Frees the worktree once this task's run ended. @param {Context} ctx */
function release(ctx) {
  if (ctx.repository && readPointer(ctx.repository)?.task === ctx.task) dropPointer(ctx.repository);
}

/** @param {Context} ctx @param {string[]} args */
function start(ctx, args) {
  const [mode] = args;
  if (args.length !== 1 || !MODES.includes(/** @type {Mode} */ (mode))) misuse("start takes one mode, auto or interactive");
  const root = readFlowRoot();
  refuseIfHeld(ctx);
  const found = ownRun(ctx);
  point(ctx);
  if (found && !hasEnded(found, root)) return [`resumed at ${found.at}, keeping mode ${found.mode}`];
  /** @type {Run} */
  const run = { flow: OWN, mode: /** @type {Mode} */ (mode), ...placedAt(root, /** @type {string} */ (root.first)), route: [], attempt: (found?.attempt ?? 0) + 1 };
  writeJson(ctx.file, run);
  return [`started at ${root.first}`, ...phaseBrief(root, run, ctx.task)];
}

/** @param {Run | undefined} run @returns {asserts run is Run} */
function requireRun(run) {
  if (!run) refuse("start the run first");
}

/** This task's open run, unless another task's open run holds the worktree. @param {Context} ctx @param {Root} root @returns {Run} */
function openRun(ctx, root) {
  const run = ownRun(ctx);
  requireRun(run);
  if (hasEnded(run, root)) refuse(`the run ended at ${run.at}`);
  refuseIfHeld(ctx);
  return run;
}

/** How often the run already entered `phase`: each entry but a current one ended with a step out of it. @param {Run} run @param {string} phase */
const entriesOf = (run, phase) => run.route.filter((step) => step.phase === phase).length + (run.at === phase ? 1 : 0);

/** Whether the run entered `next` as often as allowed, so a route into it is refused. @param {Root} root @param {Run} run @param {string | undefined} next */
const capped = (root, run, next) => next !== undefined && !root.ends.has(next) && entriesOf(run, next) >= MAX_PHASE_ENTRIES;

/** Refuses a route into a phase the run already entered as often as allowed, naming the stop outcomes. @param {Root} root @param {Run} run @param {string} next */
function refuseLoop(root, run, next) {
  if (!capped(root, run, next)) return;
  refuse(`${next} was entered ${MAX_PHASE_ENTRIES} times: stop the run with ${stopHint(root, run.at)}`);
}

/** @param {Context} ctx @param {string[]} args */
function route(ctx, args) {
  const [outcome] = args;
  if (args.length !== 1) misuse("route takes one outcome");
  const root = readFlowRoot();
  const found = openRun(ctx, root);
  const drawn = root.routes.get(found.at);
  if (!drawn) refuse(`the recorded phase ${found.at} is not in the graph`);
  const next = drawn.get(outcome);
  if (next === undefined) refuse(`${outcome} is not a route of ${found.at}: use ${[...drawn.keys()].join(", ")}`);
  refuseLoop(root, found, next);
  const missing = missingReports(root, found, outcome, ctx.task);
  if (missing.length) refuse(missing.map(({ call, report }) => `${outcome} needs ${report} in the task folder: ${call}`).join("\n"));
  /** @type {Run} */
  const run = { ...found, ...placedAt(root, next), route: [...found.route, { phase: found.at, outcome }] };
  writeJson(ctx.file, run);
  if (hasEnded(run, root)) release(ctx);
  else point(ctx);
  return [`${outcome} => ${run.at}`, ...phaseBrief(root, run, ctx.task)];
}

/** @param {Context} ctx @param {string[]} args */
function wait(ctx, args) {
  if (args.length) misuse("wait takes no argument");
  const root = readFlowRoot();
  const run = openRun(ctx, root);
  if (!mayWait(run)) refuse("an auto run never waits for the user: run the phase's calls and route its outcome");
  point(ctx, { waiting: true });
  return [`waiting for the user at ${run.at} until its next command but wait`];
}

/** @param {Context} ctx @param {string[]} args */
function next(ctx, args) {
  if (args.length) misuse("next takes no argument");
  refuseIfHeld(ctx);
  const lines = worded(needs(ctx));
  point(ctx);
  return lines;
}

/** What the run still needs before its turn may end, as cases of the contract's messages: the phase, each missing report with the outcomes that need it, the command to run, and the one that stops a run the user moved on from. @param {Context} ctx @returns {Line[]} */
function needs(ctx) {
  const run = ownRun(ctx);
  requireRun(run);
  const root = readFlowRoot();
  if (hasEnded(run, root)) refuse(`the run ended at ${run.at}`);
  const outcomes = [...(root.routes.get(run.at) ?? [])].filter(([, target]) => !capped(root, run, target)).map(([outcome]) => outcome);
  // A report several outcomes need is named once, with each of them.
  /** @type {Map<string, { report: string, call: string, by: string[] }>} */
  const neededBy = new Map();
  for (const outcome of outcomes) {
    for (const { call, report } of missingReports(root, run, outcome, ctx.task)) {
      const key = `${report}\0${call}`;
      neededBy.set(key, { report, call, by: [...(neededBy.get(key)?.by ?? []), outcome] });
    }
  }
  const route = command(ctx.task, routeHint(outcomes));
  return [
    { case: "run-open", values: { flow: run.flow, phase: run.at } },
    ...[...neededBy.values()].map(({ report, call, by }) => ({ case: "run-needs", values: { report, call, outcomes: by.join(", ") } })),
    mayWait(run) ? { case: "run-next-or-wait", values: { route, wait: command(ctx.task, "wait") } } : { case: "run-next", values: { route } },
    { case: "run-stop", values: { stop: command(ctx.task, stopHint(root, run.at)) } },
  ];
}

/** @param {Context} ctx @param {string[]} args */
function show(ctx, args) {
  if (args.length) misuse("show takes no argument");
  const run = ownRun(ctx);
  requireRun(run);
  resume(ctx);
  return [JSON.stringify(run, null, JSON_INDENT)];
}

/** What the caller is told when a command cannot complete, never a stack trace. @param {unknown} error @param {string} file */
function refusalOf(error, file) {
  if (error instanceof Refusal) return error.message;
  if (error instanceof SyntaxError) return `${file} is not valid JSON`;
  return `${file}: ${error instanceof Error ? error.message : String(error)}`;
}

/** The run's task folder, its state file and, in git, its worktree. @param {string} task @param {Repository} [repository] @returns {Context} */
const contextOf = (task, repository) => ({ task, file: path.join(task, STATE_FILE), repository });

/** What the open run of `task` still needs before its turn may end, as cases of `messages`; throws once the run is gone or ended. @param {string} task */
const stillNeeded = (task) => needs(contextOf(task));

/** @type {Record<string, (ctx: Context, args: string[]) => string[]>} */
const COMMANDS = { start, route, wait, next, show };

function main() {
  const [folder, name, ...args] = process.argv.slice(2);
  let file = folder;
  try {
    if (!folder || !name) misuse("missing arguments");
    if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) misuse(`not a folder: ${folder}`);
    if (!Object.hasOwn(COMMANDS, name)) misuse(`unknown command: ${name}`);
    // The canonical path, so a task folder spelled in another case or by its Windows short name is still one task.
    const task = fs.realpathSync.native(folder);
    const ctx = contextOf(task, repositoryOf(task));
    file = ctx.file;
    process.stdout.write(`${COMMANDS[name](ctx, args).join("\n")}\n`);
  } catch (error) {
    const usage = error instanceof Misuse;
    process.stderr.write(usage ? `${error.message}\n${USAGE}\n` : `${refusalOf(error, file)}\n`);
    process.exitCode = usage ? EXIT_USAGE : EXIT_REFUSED;
  }
}

module.exports = { stillNeeded, messages, sentenceOfCheck, CONTRACT_COPY };

if (require.main === module) main();
