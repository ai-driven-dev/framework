#!/usr/bin/env node
// @ts-check
"use strict";
// Records a run of the flow holding this script in <task-folder>/flow.json, refuses any outcome its root graph does not draw,
// and refuses an outcome while a call every path to it draws lacks its report, or, where a hook proves the calls, its proof.
const fs = require("node:fs");
const path = require("node:path");
const { readRoot, stopsAt, stopOutcomes, routeHint, readCalls, requiredCalls, drawsWait } = require("./custom/flow-graph.cjs");
const { STATE_FILE, JSON_INDENT, repositoryOf, readLedger, dropLedger, updateJson, updateLedger, readRun } = require("./flow-run.cjs");
const { audit } = require("./call-proof.cjs");

/**
 * @typedef {import("./flow-run.cjs").Mode} Mode
 * @typedef {import("./flow-run.cjs").Run} Run
 * @typedef {import("./flow-run.cjs").Ledger} Ledger
 * @typedef {import("./flow-run.cjs").Repository} Repository
 * @typedef {import("./call-proof.cjs").Lack} Lack
 * @typedef {import("./call-proof.cjs").Audit} Audit
 * @typedef {import("./custom/flow-graph.cjs").Root} Root
 * @typedef {{ ledger: Ledger, run: Run, root: Root }} Holder Another task's open run, holding the worktree.
 * @typedef {{ task: string, file: string, repository?: Repository, own?: Ledger, holder?: Holder }} Context What a command knows of its run and of the worktree's ledger.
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
// A host may prefix the skill folder with its plugin, so a flow is known by its numbered name.
const FLOW_NAME = /\d{2}-[a-z0-9-]+$/u;
// Who proves this flow's runs: sync stamps the plugin that ships the flow, a flow the generator scaffolds keeps project.
const OWNER = "aidd-orchestrator";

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

/** @param {string} [flow] @returns {Root} */
function readFlowRoot(flow = FLOW) {
  const file = path.join(flow, "SKILL.md");
  if (!fs.existsSync(file)) refuse(`${file}: missing, run the copy inside a flow's scripts folder`);
  const root = readRoot(fs.readFileSync(file, "utf8"));
  if (root.problem || !root.first) refuse(`${file}: ${root.problem ?? "no route from entry"}`);
  return root;
}

/** @param {string} folder */
function flowName(folder) {
  return folder.match(FLOW_NAME)?.[0] ?? folder;
}

/** The phase action's text, or undefined when the phase has none. @param {Root} root @param {string} phase */
function phaseText(root, phase) {
  const file = root.files.get(phase);
  return file && fs.existsSync(path.join(FLOW, file)) ? fs.readFileSync(path.join(FLOW, file), "utf8") : undefined;
}

/** A flow's runtime on a task, as a command the model can paste. @param {string} task @param {string} args @param {string} [flow] */
const command = (task, args, flow = FLOW) => `node "${path.join(flow, "scripts", path.basename(__filename))}" "${task}" ${args}`;

/** Whether the model may run `wait` in this phase: any phase of an interactive run, else a phase that draws one. @param {Run} run @param {string | undefined} text */
const mayWait = (run, text) => run.mode === INTERACTIVE || (text !== undefined && drawsWait(text));

/** What to read and run on entering a phase, so a model sees each drawn call before acting. @param {Root} root @param {Run} run @param {string} task */
function phaseBrief(root, run, task) {
  const text = phaseText(root, run.at);
  if (text === undefined) return [];
  const file = root.files.get(run.at);
  const calls = readCalls(text);
  const read = calls.length ? [`Read ${file}, then run each of these calls on the route you take:`, ...calls.map((call) => `- ${call}`)] : [`Read ${file}.`];
  return mayWait(run, text) ? [...read, `Right before asking the user, run ${command(task, "wait")}.`] : read;
}

/** @param {Run} run @param {Root} root */
function hasEnded(run, root) {
  return root.ends.has(run.at);
}

/** A route to a stopping end needs nothing. @param {Root} root @param {Run} run @param {string} outcome @param {Context} ctx @returns {Audit} */
function auditOutcome(root, run, outcome, ctx) {
  if (stopsAt(root, root.routes.get(run.at)?.get(outcome))) return { missing: [], unproven: [] };
  const text = phaseText(root, run.at);
  return audit(text === undefined ? [] : requiredCalls(text, outcome), ctx.own, ctx.task);
}

/** What a refused call lacks, in words. @param {Lack} lack */
const lacking = (lack) => [...(lack.proof ? ["a proof of the call"] : []), ...(lack.report ? [`its report ${lack.report} in the task folder`] : [])].join(" and ");

/** @param {string[]} unproven */
const unprovenLine = (unproven) => `calls unproven on this host: ${unproven.join("; ")}`;

/** Refuses while another task's open run holds the worktree: two runs would prove each other's calls. @param {Context} ctx */
function refuseIfHeld(ctx) {
  const { holder } = ctx;
  if (!holder) return;
  const stops = stopOutcomes(holder.root, holder.run.at);
  const stop = command(holder.ledger.task, stops.length ? routeHint(stops) : "next", holder.ledger.flow);
  refuse(`${holder.ledger.task} holds this worktree's open ${holder.run.flow} run at ${holder.run.at}: finish it, or stop it with ${stop}`);
}

/** Gives the worktree to this run; `keep` keeps the proofs of a resumed phase. @param {Context} ctx @param {boolean} keep */
function claim(ctx, keep) {
  if (!ctx.repository) return;
  /** @type {Ledger} */
  const fresh = { task: ctx.task, flow: FLOW, owner: OWNER, calls: [] };
  ctx.own = updateLedger(ctx.repository, (ledger) => (keep && ledger?.task === ctx.task ? { ...ledger, waiting: undefined } : fresh));
}

/** A new phase starts with no proof; an ended run frees the worktree. @param {Context} ctx @param {boolean} ended */
function enterPhase(ctx, ended) {
  if (!ctx.repository || !ctx.own) return;
  if (ended) dropLedger(ctx.repository);
  else updateLedger(ctx.repository, (ledger) => (ledger ? { ...ledger, calls: [], waiting: undefined, held: undefined } : undefined));
}

/** @param {Context} ctx @param {string[]} args */
function start(ctx, args) {
  const [mode] = args;
  if (args.length !== 1 || !MODES.includes(/** @type {Mode} */ (mode))) misuse("start takes one mode, auto or interactive");
  const root = readFlowRoot();
  const own = flowName(path.basename(FLOW));
  refuseIfHeld(ctx);
  let resumed = false;
  const run = /** @type {Run} */ (
    updateJson(ctx.file, ctx.repository, (/** @type {Run | undefined} */ found) => {
      if (found && flowName(found.flow) !== own) refuse(`this folder holds a run of ${found.flow}: give ${own} its own task folder`);
      resumed = Boolean(found && !hasEnded(found, root));
      return found && resumed ? found : { flow: own, mode: /** @type {Mode} */ (mode), at: /** @type {string} */ (root.first), route: [] };
    })
  );
  claim(ctx, resumed);
  return resumed ? [`resumed at ${run.at}, keeping mode ${run.mode}`] : [`started at ${root.first}`, ...phaseBrief(root, run, ctx.task)];
}

/** @param {Run | undefined} run @returns {asserts run is Run} */
function requireRun(run) {
  if (!run) refuse("start the run first");
}

/** How often the run already entered `phase`: each entry but a current one ended with a step out of it. @param {Run} run @param {string} phase */
const entriesOf = (run, phase) => run.route.filter((step) => step.phase === phase).length + (run.at === phase ? 1 : 0);

/** Refuses a route into a phase the run already entered as often as allowed, naming the stop outcomes. @param {Root} root @param {Run} run @param {string} next */
function refuseLoop(root, run, next) {
  if (root.ends.has(next) || entriesOf(run, next) < MAX_PHASE_ENTRIES) return;
  const stops = stopOutcomes(root, run.at);
  refuse(`${next} was entered ${MAX_PHASE_ENTRIES} times: stop the run with ${stops.length ? routeHint(stops) : "a stop outcome"}`);
}

/** @param {Context} ctx @param {string[]} args */
function route(ctx, args) {
  const [outcome] = args;
  if (args.length !== 1) misuse("route takes one outcome");
  const root = readFlowRoot();
  /** @type {string[]} */
  let unproven = [];
  const run = /** @type {Run} */ (
    updateJson(ctx.file, ctx.repository, (/** @type {Run | undefined} */ found) => {
      requireRun(found);
      if (hasEnded(found, root)) refuse(`the run ended at ${found.at}`);
      const drawn = root.routes.get(found.at);
      if (!drawn) refuse(`the recorded phase ${found.at} is not in the graph`);
      const next = drawn.get(outcome);
      if (next === undefined) refuse(`${outcome} is not a route of ${found.at}: use ${[...drawn.keys()].join(", ")}`);
      refuseLoop(root, found, next);
      const checked = auditOutcome(root, found, outcome, ctx);
      if (checked.missing.length) refuse(checked.missing.map((lack) => `${outcome} needs ${lacking(lack)}: ${lack.text}`).join("\n"));
      unproven = checked.unproven;
      return { ...found, at: next, route: [...found.route, { phase: found.at, outcome }] };
    })
  );
  enterPhase(ctx, hasEnded(run, root));
  return [...(unproven.length ? [unprovenLine(unproven)] : []), `${outcome} => ${run.at}`, ...phaseBrief(root, run, ctx.task)];
}

/** @param {Context} ctx @param {string[]} args */
function wait(ctx, args) {
  if (args.length) misuse("wait takes no argument");
  const root = readFlowRoot();
  const run = readRun(ctx.file);
  requireRun(run);
  if (hasEnded(run, root)) refuse(`the run ended at ${run.at}`);
  if (!mayWait(run, phaseText(root, run.at))) refuse(`${run.at} draws no wait for the user: run its calls and route its outcome`);
  if (ctx.repository && ctx.own) updateLedger(ctx.repository, (ledger) => (ledger ? { ...ledger, waiting: true } : undefined));
  return [`waiting for the user at ${run.at}; the next route or start resumes the run`];
}

/** What the run still needs before its turn may end: the phase, each outcome's missing calls, and the command to run. @param {Context} ctx @param {string[]} args */
function next(ctx, args) {
  if (args.length) misuse("next takes no argument");
  const run = readRun(ctx.file);
  requireRun(run);
  const root = readFlowRoot();
  if (hasEnded(run, root)) refuse(`the run ended at ${run.at}`);
  const outcomes = [...(root.routes.get(run.at)?.keys() ?? [])];
  const needs = outcomes.flatMap((outcome) => {
    const { missing } = auditOutcome(root, run, outcome, ctx);
    return missing.length ? [`- ${outcome} still needs: ${missing.map((lack) => (lack.report ? `${lack.text} (${lacking(lack)})` : lack.text)).join("; ")}`] : [];
  });
  const waitHint = mayWait(run, phaseText(root, run.at)) ? `, or ${command(ctx.task, "wait")} right before asking the user` : "";
  return [`The ${run.flow} run is open at ${run.at}: finish the phase before ending the turn.`, ...needs, `Next: ${command(ctx.task, routeHint(outcomes))} once the phase reaches that outcome${waitHint}.`];
}

/** @param {Context} ctx @param {string[]} args */
function show(ctx, args) {
  if (args.length) misuse("show takes no argument");
  const run = readRun(ctx.file);
  requireRun(run);
  return [JSON.stringify(run, null, JSON_INDENT)];
}

/** What the caller is told when a command cannot complete, never a stack trace. @param {unknown} error @param {string} file */
function refusalOf(error, file) {
  if (error instanceof Refusal) return error.message;
  if (error instanceof SyntaxError) return `${file} is not valid JSON`;
  return `${file}: ${error instanceof Error ? error.message : String(error)}`;
}

/** The ledger's run when it is still open; one whose task folder lost its run, or whose run ended, frees the worktree. @param {Ledger} ledger @returns {Holder | undefined} */
function stillOpen(ledger) {
  try {
    const run = readRun(path.join(ledger.task, STATE_FILE));
    const root = readFlowRoot(ledger.flow);
    return run && !hasEnded(run, root) ? { ledger, run, root } : undefined;
  } catch {
    return undefined;
  }
}

/** The run's task and the worktree's ledger: this task's own, or another task's open run; a stale ledger is dropped. @param {string} task @returns {Context} */
function contextOf(task) {
  const file = path.join(task, STATE_FILE);
  const repository = repositoryOf(task);
  const ledger = repository && readLedger(repository);
  if (!repository || !ledger) return { task, file, repository };
  if (ledger.task === task) return { task, file, repository, own: ledger };
  const holder = stillOpen(ledger);
  if (!holder) dropLedger(repository);
  return { task, file, repository, holder };
}

/** What the open run of `task` still needs before its turn may end; throws once the run is gone or ended. @param {string} task */
const stillNeeded = (task) => next(contextOf(task), []).join("\n");

/** @type {Record<string, (ctx: Context, args: string[]) => string[]>} */
const COMMANDS = { start, route, wait, next, show };

function main() {
  const [folder, name, ...args] = process.argv.slice(2);
  let file = folder;
  try {
    if (!folder || !name) misuse("missing arguments");
    if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) misuse(`not a folder: ${folder}`);
    if (!Object.hasOwn(COMMANDS, name)) misuse(`unknown command: ${name}`);
    const ctx = contextOf(fs.realpathSync(folder));
    file = ctx.file;
    process.stdout.write(`${COMMANDS[name](ctx, args).join("\n")}\n`);
  } catch (error) {
    const usage = error instanceof Misuse;
    process.stderr.write(usage ? `${error.message}\n${USAGE}\n` : `${refusalOf(error, file)}\n`);
    process.exitCode = usage ? EXIT_USAGE : EXIT_REFUSED;
  }
}

module.exports = { stillNeeded };

if (require.main === module) main();
