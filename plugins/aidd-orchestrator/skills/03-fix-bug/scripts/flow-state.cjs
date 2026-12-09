#!/usr/bin/env node
// @ts-check
"use strict";
// Records a run of the flow holding this script in <task-folder>/flow.json, refuses any outcome its root graph does not draw,
// and, where a hook proves the calls, refuses an outcome while a call every path to it draws has no proof since the phase began.
const fs = require("node:fs");
const path = require("node:path");
const { readRoot, readCalls, callOf, requiredCalls, drawsWait } = require("./custom/flow-graph.cjs");
const { STATE_FILE, openRun, pointAt, releaseRun, updateRun, readRun } = require("./flow-run.cjs");

/**
 * @typedef {"auto" | "interactive"} Mode
 * @typedef {{ phase: string, outcome: string }} Step
 * @typedef {{ kind: "skill" | "agent", id: string }} Call
 * @typedef {Call & { at: string, phase: string }} Proof
 * @typedef {{ host: string, kinds: Call["kind"][] }} Seen
 * @typedef {{ flow: string, mode: Mode, at: string, since: string, route: Step[], calls?: Proof[], seen?: Seen, waiting?: boolean }} Run
 * @typedef {{ first: string, routes: Map<string, Map<string, string>>, ends: Set<string>, stops: Set<string>, files: Map<string, string> }} Root
 * @typedef {{ missing: string[], unproven: string[] }} Audit
 */

const USAGE = "usage: flow-state.cjs <task-folder> start <auto|interactive> | route <outcome> | wait | next | show";
const EXIT_REFUSED = 1;
const EXIT_USAGE = 2;
/** @type {readonly Mode[]} */
const MODES = ["auto", "interactive"];
const JSON_INDENT = 2;
const FLOW = path.resolve(__dirname, "..");
const SCRIPT = __filename;
// A host may prefix the skill folder with its plugin, so a flow is known by its numbered name.
const FLOW_NAME = /\d{2}-[a-z0-9-]+$/u;
// The host's own subagent, which standard rule 2 hands a missing agent's brief: it proves any agent call, whatever brief it carried.
const DEFAULT_AGENTS = new Set(["general", "general-purpose", "default", "worker"]);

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

/** @returns {Root} */
function readFlowRoot() {
  const file = path.join(FLOW, "SKILL.md");
  if (!fs.existsSync(file)) refuse(`${file}: missing, run the copy inside a flow's scripts folder`);
  const graph = readRoot(fs.readFileSync(file, "utf8"));
  if (graph.problem || !graph.first) refuse(`${file}: ${graph.problem ?? "no route from entry"}`);
  const targets = [...graph.routes.values()].flatMap((drawn) => [...drawn.values()]);
  const ends = new Set(targets.filter((id) => !graph.phases.has(id)));
  return { first: graph.first, routes: graph.routes, ends, stops: stoppingEnds(graph.first, graph.routes, ends), files: graph.files };
}

/**
 * The ends a run may reach with no proof, so it can always stop honestly. The success end is the one the run reaches
 * last: the end whose fewest phases from entry are the most. Every other end stops the run. Ends tied for the most
 * keep their proofs: the graph cannot tell them apart.
 * @param {string} first @param {Map<string, Map<string, string>>} routes @param {Set<string>} ends
 */
function stoppingEnds(first, routes, ends) {
  /** @type {Map<string, number>} */
  const depth = new Map([[first, 1]]);
  for (const [id, phases] of depth) {
    if (ends.has(id)) continue;
    for (const next of routes.get(id)?.values() ?? []) if (!depth.has(next)) depth.set(next, phases + (ends.has(next) ? 0 : 1));
  }
  const deepest = Math.max(...[...ends].map((end) => depth.get(end) ?? 0));
  return new Set([...ends].filter((end) => (depth.get(end) ?? 0) < deepest));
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
  if (wanted.kind !== recorded.kind) return false;
  if (wanted.kind === "agent") return recorded.id === wanted.id || recorded.id.endsWith(`-${wanted.id}`) || recorded.id.endsWith(`:${wanted.id}`);
  const want = skillParts(wanted.id);
  const got = skillParts(recorded.id);
  if (got.plugin !== undefined) return got.folder === want.folder && (want.plugin === undefined || want.plugin === got.plugin);
  return got.folder === want.folder || (want.plugin !== undefined && got.folder === `${want.plugin}-${want.folder}`);
}

/** @param {Call} recorded */
const isDefaultAgent = (recorded) => recorded.kind === "agent" && DEFAULT_AGENTS.has(recorded.id);

/**
 * Each required call node takes one proof of its own: a named proof first, then a default subagent for an agent call.
 * A call of a kind the host never showed is unproven, never missing.
 * @param {string[]} required call node texts
 * @param {Run} run
 * @returns {Audit}
 */
function audit(required, run) {
  const kinds = new Set(run.seen?.kinds ?? []);
  // A run recorded before phases had an entry time counts every proof of its phase.
  const since = run.since ?? "";
  const left = (run.calls ?? []).filter((proof) => proof.phase === run.at && proof.at >= since);
  /** @type {Audit} */
  const found = { missing: [], unproven: [] };
  for (const text of required) {
    const wanted = /** @type {Call} */ (callOf(text));
    if (!wanted) continue;
    if (!kinds.has(wanted.kind)) {
      found.unproven.push(text);
      continue;
    }
    const named = left.findIndex((proof) => !isDefaultAgent(proof) && proves(wanted, proof));
    const taken = named >= 0 ? named : left.findIndex((proof) => wanted.kind === "agent" && isDefaultAgent(proof));
    if (taken >= 0) left.splice(taken, 1);
    else found.missing.push(text);
  }
  return found;
}

/** A route to a stopping end needs no proof. @param {Root} root @param {Run} run @param {string} outcome @returns {Audit} */
function auditOutcome(root, run, outcome) {
  if (root.stops.has(root.routes.get(run.at)?.get(outcome) ?? "")) return { missing: [], unproven: [] };
  const text = phaseText(root, run.at);
  return audit(text === undefined ? [] : requiredCalls(text, outcome), run);
}

/** @param {string[]} unproven */
const unprovenLine = (unproven) => `calls unproven on this host: ${unproven.join("; ")}`;

/** @param {string} file @param {string[]} args @param {string} task */
function start(file, args, task) {
  const [mode] = args;
  if (args.length !== 1 || !MODES.includes(/** @type {Mode} */ (mode))) misuse("start takes one mode, auto or interactive");
  const root = readFlowRoot();
  const own = flowName(path.basename(FLOW));
  let resumed = false;
  const run = /** @type {Run} */ (
    updateRun(file, (/** @type {Run | undefined} */ found) => {
      if (found && flowName(found.flow) !== own) refuse(`this folder holds a run of ${found.flow}: give ${own} its own task folder`);
      resumed = Boolean(found && !hasEnded(found, root));
      if (found && resumed) return { ...found, waiting: undefined };
      return { flow: own, mode: /** @type {Mode} */ (mode), at: root.first, since: new Date().toISOString(), route: [] };
    })
  );
  pointAt({ task, flow: FLOW });
  if (resumed) say(`resumed at ${run.at}, keeping mode ${run.mode}`);
  else [`started at ${root.first}`, ...phaseBrief(root, root.first, task)].forEach(say);
}

/** @param {Run | undefined} run @returns {asserts run is Run} */
function requireRun(run) {
  if (!run) refuse("start the run first");
}

/** @param {string} file @param {string[]} args @param {string} task */
function route(file, args, task) {
  const [outcome] = args;
  if (args.length !== 1) misuse("route takes one outcome");
  const root = readFlowRoot();
  /** @type {string[]} */
  let unproven = [];
  const run = /** @type {Run} */ (
    updateRun(file, (/** @type {Run | undefined} */ found) => {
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
  if (hasEnded(run, root)) releaseRun(task);
  [...(unproven.length ? [unprovenLine(unproven)] : []), `${outcome} => ${run.at}`, ...phaseBrief(root, run.at, task)].forEach(say);
}

/** @param {string} file @param {string[]} args */
function wait(file, args) {
  if (args.length) misuse("wait takes no argument");
  const root = readFlowRoot();
  const run = /** @type {Run} */ (
    updateRun(file, (/** @type {Run | undefined} */ found) => {
      requireRun(found);
      if (hasEnded(found, root)) refuse(`the run ended at ${found.at}`);
      const text = phaseText(root, found.at);
      if (text === undefined || !drawsWait(text)) refuse(`${found.at} draws no wait for the user: run its calls and route its outcome`);
      return { ...found, waiting: true };
    })
  );
  say(`waiting for the user at ${run.at}; the next route or start resumes the run`);
}

/** What the run still needs before its turn may end: the phase, each outcome's missing calls, and the command to run. @param {Run | undefined} run @param {string[]} args @param {string} task */
function next(run, args, task) {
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

/** @param {Run | undefined} run @param {string[]} args */
function show(run, args) {
  if (args.length) misuse("show takes no argument");
  requireRun(run);
  say(JSON.stringify(run, null, JSON_INDENT));
}

/** @param {string} file */
const loadRun = (file) => /** @type {Run | undefined} */ (readRun(file));

/** What the caller is told when a command cannot complete, never a stack trace. @param {unknown} error @param {string} file */
function refusalOf(error, file) {
  if (error instanceof Refusal) return error.message;
  if (error instanceof SyntaxError) return `${file} is not valid JSON`;
  const reason = error instanceof Error ? ("code" in error ? String(error.code) : error.message) : String(error);
  return `${file}: cannot write, ${reason}`;
}

function main() {
  const [folder, name, ...args] = process.argv.slice(2);
  if (!folder || !name) misuse("missing arguments");
  if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) misuse(`not a folder: ${folder}`);
  const task = fs.realpathSync(folder);
  const file = path.join(task, STATE_FILE);
  // Expires an idle run's pointer before this command counts as activity.
  openRun(task);
  try {
    if (name === "start") start(file, args, task);
    else if (name === "route") route(file, args, task);
    else if (name === "wait") wait(file, args);
    else if (name === "next") next(loadRun(file), args, task);
    else if (name === "show") show(loadRun(file), args);
    else misuse(`unknown command: ${name}`);
  } catch (error) {
    process.stderr.write(`${refusalOf(error, file)}\n`);
    process.exitCode = EXIT_REFUSED;
  }
}

main();
