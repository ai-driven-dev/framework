#!/usr/bin/env node
// @ts-check
"use strict";
// Records a run of the flow holding this script in <task-folder>/flow.json, refuses any outcome its root graph does not draw,
// and refuses an outcome while a call every path to it draws lacks its report, or, where a hook proves the calls, its proof.
const fs = require("node:fs");
const path = require("node:path");
const { SUCCESS_END, readRoot, readCalls, callOf, reportOf, requiredCalls, drawsWait } = require("./custom/flow-graph.cjs");
const { STATE_FILE, JSON_INDENT, repositoryOf, readLedger, dropLedger, updateRun, updateLedger, readRun } = require("./flow-run.cjs");

/**
 * @typedef {import("./flow-run.cjs").Mode} Mode
 * @typedef {import("./flow-run.cjs").Call} Call
 * @typedef {import("./flow-run.cjs").Run} Run
 * @typedef {import("./flow-run.cjs").Ledger} Ledger
 * @typedef {import("./flow-run.cjs").Repository} Repository
 * @typedef {{ first: string, routes: Map<string, Map<string, string>>, ends: Set<string>, files: Map<string, string> }} Root
 * @typedef {{ text: string, proof: boolean, report?: string }} Lack A refused call node: whether it lacks its proof, and the declared report missing from the task folder.
 * @typedef {{ missing: Lack[], unproven: string[] }} Audit
 * @typedef {{ task: string, file: string, repository?: Repository, holder?: Ledger, idle: boolean }} Context What a command knows of its run and of the worktree's ledger.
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
const SCRIPT = __filename;
// A host may prefix the skill folder with its plugin, so a flow is known by its numbered name.
const FLOW_NAME = /\d{2}-[a-z0-9-]+$/u;
// Who proves this flow's runs: sync stamps the plugin that ships the flow, a flow the generator scaffolds keeps project.
const OWNER = "aidd-orchestrator";
// A framework plugin's agent a host names `<plugin>-<name>`, such as `aidd-orchestrator-reviewer`.
const PLUGIN_AGENT = /^aidd-[a-z0-9]+-/u;

class Refusal extends Error {}

/** @param {string} message @returns {never} */
function refuse(message) {
  throw new Refusal(message);
}

/** @param {string} message @returns {never} */
function misuse(message) {
  process.stderr.write(`${message}\n${USAGE}\n`);
  process.exit(EXIT_USAGE);
}

/** @param {string} line */
function say(line) {
  process.stdout.write(`${line}\n`);
}

/** @param {string} [flow] @returns {Root} */
function readFlowRoot(flow = FLOW) {
  const file = path.join(flow, "SKILL.md");
  if (!fs.existsSync(file)) refuse(`${file}: missing, run the copy inside a flow's scripts folder`);
  const graph = readRoot(fs.readFileSync(file, "utf8"));
  if (graph.problem || !graph.first) refuse(`${file}: ${graph.problem ?? "no route from entry"}`);
  const targets = [...graph.routes.values()].flatMap((drawn) => [...drawn.values()]);
  return { first: graph.first, routes: graph.routes, ends: new Set(targets.filter((id) => !graph.phases.has(id))), files: graph.files };
}

/** Whether a route to `target` stops the run: any end but the success end. @param {Root} root @param {string | undefined} target */
const stopsAt = (root, target) => target !== undefined && target !== SUCCESS_END && root.ends.has(target);

/** The outcomes of `phase` that stop the run. @param {Root} root @param {string} phase */
const stopOutcomes = (root, phase) => [...(root.routes.get(phase) ?? [])].filter(([, target]) => stopsAt(root, target)).map(([outcome]) => outcome);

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
const command = (task, args, flow = FLOW) => `node "${path.join(flow, "scripts", path.basename(SCRIPT))}" "${task}" ${args}`;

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

/** A skill id as its plugin, when named, and its folder. @param {string} id */
function skillParts(id) {
  const colon = id.indexOf(":");
  return colon < 0 ? { folder: id } : { plugin: id.slice(0, colon), folder: id.slice(colon + 1) };
}

/**
 * Whether a recorded call proves a call node's call. A host may drop the plugin (`05-review`), join it with a dash
 * (`aidd-dev-05-review`, `aidd-orchestrator-reviewer`) or keep it (`aidd-dev:05-review`): the folder, or name, decides, and the plugin when both name one.
 * @param {Call} wanted @param {Call} recorded
 */
function proves(wanted, recorded) {
  if (wanted.kind !== recorded.kind || recorded.fallback) return false;
  if (wanted.kind === "agent") return [recorded.id, recorded.id.replace(PLUGIN_AGENT, ""), recorded.id.slice(recorded.id.indexOf(":") + 1)].includes(wanted.id);
  const want = skillParts(wanted.id);
  const got = skillParts(recorded.id);
  if (got.plugin !== undefined) return got.folder === want.folder && (want.plugin === undefined || want.plugin === got.plugin);
  if (got.folder === want.folder) return true;
  return want.plugin === undefined ? got.folder.endsWith(`-${want.folder}`) : got.folder === `${want.plugin}-${want.folder}`;
}

/** Takes the proof of `wanted` out of `left`: a named proof first, then a default subagent for an agent call. @param {Call} wanted @param {Call[]} left */
function takeProof(wanted, left) {
  const named = left.findIndex((proof) => proves(wanted, proof));
  const taken = named >= 0 ? named : left.findIndex((proof) => wanted.kind === "agent" && proof.kind === "agent" && proof.fallback === true);
  return taken >= 0 && left.splice(taken, 1).length > 0;
}

/**
 * Whether the host could have missed a skill call: one a subagent loaded, on a host whose hook never sees a subagent's calls.
 * @param {Call} wanted @param {Ledger} ledger
 */
const hiddenInSubagent = (wanted, ledger) => wanted.kind === "skill" && ledger.seen?.subagents === false && ledger.calls.some((proof) => proof.kind === "agent");

/**
 * Each required call node takes one proof of its own, and its declared report must be in the task folder on every host.
 * A call the host could not show is unproven, never missing.
 * @param {string[]} required call node texts
 * @param {Ledger | undefined} ledger the proofs of the current phase
 * @param {string} task
 * @returns {Audit}
 */
function audit(required, ledger, task) {
  const kinds = new Set(ledger?.seen?.kinds ?? []);
  const left = [...(ledger?.calls ?? [])];
  /** @type {Audit} */
  const found = { missing: [], unproven: [] };
  for (const text of required) {
    const wanted = callOf(text);
    if (!wanted) continue;
    const declared = reportOf(text);
    const report = declared !== undefined && !fs.existsSync(path.join(task, declared)) ? declared : undefined;
    const shown = ledger !== undefined && kinds.has(wanted.kind);
    const proved = shown && takeProof(wanted, left);
    const proof = shown && !proved && !hiddenInSubagent(wanted, ledger);
    if (!proved && !proof) found.unproven.push(text);
    if (proof || report) found.missing.push({ text, proof, report });
  }
  return found;
}

/** A route to a stopping end needs nothing. @param {Root} root @param {Run} run @param {string} outcome @param {Context} ctx @returns {Audit} */
function auditOutcome(root, run, outcome, ctx) {
  if (stopsAt(root, root.routes.get(run.at)?.get(outcome))) return { missing: [], unproven: [] };
  const text = phaseText(root, run.at);
  return audit(text === undefined ? [] : requiredCalls(text, outcome), mine(ctx), ctx.task);
}

/** What a refused call lacks, in words. @param {Lack} lack */
const lacking = (lack) => [...(lack.proof ? ["a proof of the call"] : []), ...(lack.report ? [`its report ${lack.report} in the task folder`] : [])].join(" and ");

/** @param {string[]} unproven */
const unprovenLine = (unproven) => `calls unproven on this host: ${unproven.join("; ")}`;

/** This task's ledger, when it holds the worktree. @param {Context} ctx */
const mine = (ctx) => (ctx.holder?.task === ctx.task ? ctx.holder : undefined);

/** The command that stops the holder's run, from its own runtime. @param {Ledger} holder @param {Run} run @param {Root} root */
function stopCommand(holder, run, root) {
  const stops = stopOutcomes(root, run.at);
  return command(holder.task, stops.length ? `route <${stops.join("|")}>` : "next", holder.flow);
}

/** Refuses while another task's open run holds the worktree: two runs would prove each other's calls. @param {Context} ctx */
function refuseIfHeld(ctx) {
  const holder = ctx.holder;
  if (!holder || holder.task === ctx.task) return;
  let run;
  let root;
  try {
    run = readRun(path.join(holder.task, STATE_FILE));
    root = readFlowRoot(holder.flow);
  } catch {
    return;
  }
  // An ended run dropped the ledger on its terminal route.
  if (!run) return;
  refuse(`${holder.task} holds this worktree's open ${run.flow} run at ${run.at}: finish it, or stop it with ${stopCommand(holder, run, root)}`);
}

/** A fresh ledger of this run: no proof yet. @param {Context} ctx @returns {Ledger} */
const freshLedger = (ctx) => ({ task: ctx.task, flow: FLOW, owner: OWNER, calls: [] });

/** Gives the worktree to this run unless another task's run holds it; `keep` keeps the proofs of a resumed phase. @param {Context} ctx @param {boolean} keep */
function claim(ctx, keep) {
  if (!ctx.repository || (ctx.holder && ctx.holder.task !== ctx.task)) return;
  ctx.holder = updateLedger(ctx.repository, (ledger) => (keep && ledger?.task === ctx.task ? { ...ledger, waiting: undefined } : freshLedger(ctx)));
}

/** A new phase starts with no proof; an ended run frees the worktree. @param {Context} ctx @param {boolean} ended */
function enterPhase(ctx, ended) {
  if (!ctx.repository || !mine(ctx)) return;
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
    updateRun(ctx.file, (found) => {
      if (found && flowName(found.flow) !== own) refuse(`this folder holds a run of ${found.flow}: give ${own} its own task folder`);
      resumed = Boolean(found && !hasEnded(found, root));
      return found && resumed ? found : { flow: own, mode: /** @type {Mode} */ (mode), at: root.first, route: [] };
    })
  );
  claim(ctx, resumed);
  if (resumed) say(`resumed at ${run.at}, keeping mode ${run.mode}`);
  else [`started at ${root.first}`, ...phaseBrief(root, run, ctx.task)].forEach(say);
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
  refuse(`${next} was entered ${MAX_PHASE_ENTRIES} times: stop the run with ${stops.length ? `route <${stops.join("|")}>` : "a stop outcome"}`);
}

/** @param {Context} ctx @param {string[]} args */
function route(ctx, args) {
  const [outcome] = args;
  if (args.length !== 1) misuse("route takes one outcome");
  const root = readFlowRoot();
  /** @type {string[]} */
  let unproven = [];
  const run = /** @type {Run} */ (
    updateRun(ctx.file, (found) => {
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
  [...(unproven.length ? [unprovenLine(unproven)] : []), `${outcome} => ${run.at}`, ...phaseBrief(root, run, ctx.task)].forEach(say);
}

/** @param {Context} ctx @param {string[]} args */
function wait(ctx, args) {
  if (args.length) misuse("wait takes no argument");
  const root = readFlowRoot();
  const run = readRun(ctx.file);
  requireRun(run);
  if (hasEnded(run, root)) refuse(`the run ended at ${run.at}`);
  if (!mayWait(run, phaseText(root, run.at))) refuse(`${run.at} draws no wait for the user: run its calls and route its outcome`);
  if (ctx.repository && mine(ctx)) updateLedger(ctx.repository, (ledger) => (ledger ? { ...ledger, waiting: true } : undefined));
  say(`waiting for the user at ${run.at}; the next route or start resumes the run`);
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
  [`The ${run.flow} run is open at ${run.at}: finish the phase before ending the turn.`, ...needs, `Next: ${command(ctx.task, `route <${outcomes.join("|")}>`)} once the phase reaches that outcome${waitHint}.`].forEach(say);
}

/** @param {Context} ctx @param {string[]} args */
function show(ctx, args) {
  if (args.length) misuse("show takes no argument");
  const run = readRun(ctx.file);
  requireRun(run);
  say(JSON.stringify(run, null, JSON_INDENT));
}

/** What the caller is told when a command cannot complete, never a stack trace. @param {unknown} error @param {string} file */
function refusalOf(error, file) {
  if (error instanceof Refusal) return error.message;
  if (error instanceof SyntaxError) return `${file} is not valid JSON`;
  const reason = error instanceof Error ? ("code" in error ? String(error.code) : error.message) : String(error);
  return `${file}: cannot write, ${reason}`;
}

/** The run's task and the worktree's ledger, an idle one dropped before this command counts as activity. @param {string} task @returns {Context} */
function contextOf(task) {
  const repository = repositoryOf(task);
  const found = repository && readLedger(repository);
  if (repository && found?.idle) dropLedger(repository);
  return { task, file: path.join(task, STATE_FILE), repository, holder: found && !found.idle ? found.ledger : undefined, idle: Boolean(found?.idle && found.ledger.task === task) };
}

/** An open run of this task takes the worktree back when it is free, so its calls are proved again. @param {Context} ctx */
function reclaim(ctx) {
  try {
    const run = readRun(ctx.file);
    if (run && !hasEnded(run, readFlowRoot())) claim(ctx, true);
  } catch {
    // the command itself names what is wrong with the run
  }
}

/** The resume command a refusal adds once the run sat idle past the state age. @param {Context} ctx */
function resumeHint(ctx) {
  if (!ctx.idle) return "";
  let mode = "auto";
  try {
    mode = readRun(ctx.file)?.mode ?? mode;
  } catch {
    // an unreadable run keeps the default mode in the hint
  }
  return `\nThis run sat idle for over a day; resume it with ${command(ctx.task, `start ${mode}`)}`;
}

/** @type {Record<string, (ctx: Context, args: string[]) => void>} */
const COMMANDS = { start, route, wait, next, show };
const RECLAIMING = new Set(["route", "wait", "next"]);

function main() {
  const [folder, name, ...args] = process.argv.slice(2);
  if (!folder || !name) misuse("missing arguments");
  if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) misuse(`not a folder: ${folder}`);
  if (!Object.hasOwn(COMMANDS, name)) misuse(`unknown command: ${name}`);
  const ctx = contextOf(fs.realpathSync(folder));
  try {
    if (RECLAIMING.has(name)) reclaim(ctx);
    COMMANDS[name](ctx, args);
  } catch (error) {
    process.stderr.write(`${refusalOf(error, ctx.file)}${error instanceof Refusal ? resumeHint(ctx) : ""}\n`);
    process.exitCode = EXIT_REFUSED;
  }
}

main();
