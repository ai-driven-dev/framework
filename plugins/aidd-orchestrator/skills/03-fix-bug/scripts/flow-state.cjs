#!/usr/bin/env node
// @ts-check
"use strict";
// Records a run of the flow holding this script in <task-folder>/flow.json, refuses any outcome its root graph does not draw,
// and, where a hook proves the calls, refuses an outcome while a call every path to it draws has no proof since the phase began.
const fs = require("node:fs");
const path = require("node:path");
const { SUCCESS_END, readRoot, readCalls, callOf, requiredCalls, drawsWait } = require("./custom/flow-graph.cjs");
const { STATE_FILE, JSON_INDENT, repositoryOf, readPointer, dropPointer, pointAt, updateRun, readRun } = require("./flow-run.cjs");

/**
 * @typedef {import("./flow-run.cjs").Mode} Mode
 * @typedef {import("./flow-run.cjs").Call} Call
 * @typedef {import("./flow-run.cjs").Run} Run
 * @typedef {import("./flow-run.cjs").Pointer} Pointer
 * @typedef {import("./flow-run.cjs").Repository} Repository
 * @typedef {{ first: string, routes: Map<string, Map<string, string>>, ends: Set<string>, files: Map<string, string> }} Root
 * @typedef {{ missing: string[], unproven: string[] }} Audit
 * @typedef {{ task: string, file: string, repository?: Repository, holder?: Pointer, idle: boolean }} Context What a command knows of its run and of the worktree's pointer.
 */

const USAGE = "usage: flow-state.cjs <task-folder> start <auto|interactive> | route <outcome> | wait | next | show";
const EXIT_REFUSED = 1;
const EXIT_USAGE = 2;
/** @type {readonly Mode[]} */
const MODES = ["auto", "interactive"];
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

/** @param {string} folder */
function flowName(folder) {
  return folder.match(FLOW_NAME)?.[0] ?? folder;
}

/** The phase action's text, or undefined when the phase has none. @param {Root} root @param {string} phase */
function phaseText(root, phase) {
  const file = root.files.get(phase);
  return file && fs.existsSync(path.join(FLOW, file)) ? fs.readFileSync(path.join(FLOW, file), "utf8") : undefined;
}

/** This script on the task, as a command the model can paste. @param {string} task @param {string} args */
const command = (task, args) => `node "${SCRIPT}" "${task}" ${args}`;

/** What to read and run on entering a phase, so a model sees each drawn call before acting. @param {Root} root @param {string} phase @param {string} task */
function phaseBrief(root, phase, task) {
  const text = phaseText(root, phase);
  if (text === undefined) return [];
  const file = root.files.get(phase);
  const calls = readCalls(text);
  const read = calls.length ? [`Read ${file}, then run each of these calls on the route you take:`, ...calls.map((call) => `- ${call}`)] : [`Read ${file}.`];
  return drawsWait(text) ? [...read, `Right before asking the user, run ${command(task, "wait")}.`] : read;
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

/**
 * Each required call node takes one proof of its own: a named proof first, then a default subagent for an agent call.
 * A call of a kind the host never showed is unproven, never missing.
 * @param {string[]} required call node texts
 * @param {Run} run
 * @returns {Audit}
 */
function audit(required, run) {
  const kinds = new Set(run.seen?.kinds ?? []);
  const left = (run.calls ?? []).filter((proof) => proof.phase === run.at && proof.at >= run.since);
  /** @type {Audit} */
  const found = { missing: [], unproven: [] };
  for (const text of required) {
    const wanted = /** @type {Call} */ (callOf(text));
    if (!wanted) continue;
    if (!kinds.has(wanted.kind)) {
      found.unproven.push(text);
      continue;
    }
    const named = left.findIndex((proof) => proves(wanted, proof));
    const taken = named >= 0 ? named : left.findIndex((proof) => wanted.kind === "agent" && proof.kind === "agent" && proof.fallback === true);
    if (taken >= 0) left.splice(taken, 1);
    else found.missing.push(text);
  }
  return found;
}

/** A route to a stopping end needs no proof. @param {Root} root @param {Run} run @param {string} outcome @returns {Audit} */
function auditOutcome(root, run, outcome) {
  if (stopsAt(root, root.routes.get(run.at)?.get(outcome))) return { missing: [], unproven: [] };
  const text = phaseText(root, run.at);
  return audit(text === undefined ? [] : requiredCalls(text, outcome), run);
}

/** @param {string[]} unproven */
const unprovenLine = (unproven) => `calls unproven on this host: ${unproven.join("; ")}`;

/** The outcomes of the run's phase that stop it, as the route command of its own runtime. @param {Pointer} holder @param {Run} run @param {Root} root */
function stopCommand(holder, run, root) {
  const stops = [...(root.routes.get(run.at) ?? [])].filter(([, target]) => stopsAt(root, target)).map(([outcome]) => outcome);
  const script = path.join(holder.flow, "scripts", "flow-state.cjs");
  return stops.length ? `node "${script}" "${holder.task}" route <${stops.join("|")}>` : `node "${script}" "${holder.task}" next`;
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
  // An ended run released the pointer on its terminal route.
  if (!run) return;
  refuse(`${holder.task} holds this worktree's open ${run.flow} run at ${run.at}: finish it, or stop it with ${stopCommand(holder, run, root)}`);
}

/** Points the worktree at this run unless another task's run holds it. @param {Context} ctx */
function claim(ctx) {
  if (ctx.repository && (!ctx.holder || ctx.holder.task === ctx.task)) pointAt(ctx.repository, { task: ctx.task, flow: FLOW, owner: OWNER });
}

/** Releases the worktree when this run holds it. @param {Context} ctx */
function release(ctx) {
  if (ctx.repository && ctx.holder?.task === ctx.task) dropPointer(ctx.repository);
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
      if (found && resumed) return { ...found, waiting: undefined };
      return { flow: own, mode: /** @type {Mode} */ (mode), at: root.first, since: new Date().toISOString(), route: [] };
    })
  );
  claim(ctx);
  if (resumed) say(`resumed at ${run.at}, keeping mode ${run.mode}`);
  else [`started at ${root.first}`, ...phaseBrief(root, root.first, ctx.task)].forEach(say);
}

/** @param {Run | undefined} run @returns {asserts run is Run} */
function requireRun(run) {
  if (!run) refuse("start the run first");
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
      const checked = auditOutcome(root, found, outcome);
      if (checked.missing.length) refuse(checked.missing.map((text) => `${outcome} needs a proof of the call: ${text}`).join("\n"));
      unproven = checked.unproven;
      return { ...found, at: next, since: new Date().toISOString(), route: [...found.route, { phase: found.at, outcome }], waiting: undefined };
    })
  );
  if (hasEnded(run, root)) release(ctx);
  [...(unproven.length ? [unprovenLine(unproven)] : []), `${outcome} => ${run.at}`, ...phaseBrief(root, run.at, ctx.task)].forEach(say);
}

/** @param {Context} ctx @param {string[]} args */
function wait(ctx, args) {
  if (args.length) misuse("wait takes no argument");
  const root = readFlowRoot();
  const run = /** @type {Run} */ (
    updateRun(ctx.file, (found) => {
      requireRun(found);
      if (hasEnded(found, root)) refuse(`the run ended at ${found.at}`);
      const text = phaseText(root, found.at);
      if (text === undefined || !drawsWait(text)) refuse(`${found.at} draws no wait for the user: run its calls and route its outcome`);
      return { ...found, waiting: true };
    })
  );
  say(`waiting for the user at ${run.at}; the next route or start resumes the run`);
}

/** What the run still needs before its turn may end: the phase, each outcome's missing calls, and the command to run. @param {Context} ctx @param {string[]} args */
function next(ctx, args) {
  const run = readRun(ctx.file);
  const task = ctx.task;
  if (args.length) misuse("next takes no argument");
  requireRun(run);
  const root = readFlowRoot();
  if (hasEnded(run, root)) refuse(`the run ended at ${run.at}`);
  const outcomes = [...(root.routes.get(run.at)?.keys() ?? [])];
  const text = phaseText(root, run.at);
  const needs = outcomes.flatMap((outcome) => {
    const { missing } = auditOutcome(root, run, outcome);
    return missing.length ? [`- ${outcome} still needs: ${missing.join("; ")}`] : [];
  });
  const waitHint = text !== undefined && drawsWait(text) ? `, or ${command(task, "wait")} right before asking the user` : "";
  [`The ${run.flow} run is open at ${run.at}: finish the phase before ending the turn.`, ...needs, `Next: ${command(task, `route <${outcomes.join("|")}>`)} once the phase reaches that outcome${waitHint}.`].forEach(say);
}

/** @param {Context} ctx @param {string[]} args */
function show(ctx, args) {
  const run = readRun(ctx.file);
  if (args.length) misuse("show takes no argument");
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

/** The run's task and the worktree's pointer, an idle one dropped before this command counts as activity. @param {string} task @returns {Context} */
function contextOf(task) {
  const repository = repositoryOf(task);
  const pointed = repository && readPointer(repository);
  if (repository && pointed?.idle) dropPointer(repository);
  return { task, file: path.join(task, STATE_FILE), repository, holder: pointed && !pointed.idle ? pointed.pointer : undefined, idle: Boolean(pointed?.idle && pointed.pointer.task === task) };
}

/** An open run of this task takes the worktree back when it is free, so its calls are proved again. @param {Context} ctx */
function reclaim(ctx) {
  try {
    const run = readRun(ctx.file);
    if (run && !hasEnded(run, readFlowRoot())) claim(ctx);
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
