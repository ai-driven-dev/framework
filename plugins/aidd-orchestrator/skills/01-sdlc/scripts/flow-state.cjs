#!/usr/bin/env node
// @ts-check
"use strict";
// Records a run of the flow holding this script in <task-folder>/flow.json, and refuses any outcome its root graph does not draw.
// One caller at a time: two concurrent route calls can both read then both write, and one of them is lost.
const fs = require("node:fs");
const path = require("node:path");
const { readRoot } = require("./custom/flow-graph.cjs");

/**
 * @typedef {"auto" | "interactive"} Mode
 * @typedef {{ phase: string, outcome: string, sha?: string }} Step
 * @typedef {{ flow: string, mode: Mode, at: string, route: Step[], sha: string | null }} Run
 * @typedef {{ first: string, routes: Map<string, Map<string, string>>, ends: Set<string> }} Root
 */

const USAGE = "usage: flow-state.cjs <task-folder> start <auto|interactive> | route <outcome> [--sha <sha>] | show";
const EXIT_REFUSED = 1;
const EXIT_USAGE = 2;
/** @type {readonly Mode[]} */
const MODES = ["auto", "interactive"];
const SHA = /^[0-9a-f]{7,40}$/u;
const SHA_FLAG = "--sha";
const STATE_FILE = "flow.json";
const JSON_INDENT = 2;
const FLOW = path.resolve(__dirname, "..");
// A host may prefix the skill folder with its plugin, so a flow is known by its numbered name.
const FLOW_NAME = /\d{2}-[a-z0-9-]+$/u;

/** @param {string} message @returns {never} */
function refuse(message) {
  process.stderr.write(`${message}\n`);
  process.exit(EXIT_REFUSED);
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
  return { first: graph.first, routes: graph.routes, ends: new Set(targets.filter((id) => !graph.phases.has(id))) };
}

/** @param {string} file @returns {Run | null} */
function loadRun(file) {
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return refuse(`${file} is not valid JSON`);
  }
}

/** Writes beside the file then renames over it, so a reader never sees half a state. @param {string} file @param {Run} run */
function saveRun(file, run) {
  const temp = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(temp, `${JSON.stringify(run, null, JSON_INDENT)}\n`);
    fs.renameSync(temp, file);
  } catch (error) {
    fs.rmSync(temp, { force: true });
    const reason = error instanceof Error ? ("code" in error ? String(error.code) : error.message) : String(error);
    refuse(`${file}: cannot write, ${reason}`);
  }
}

/** @param {string} folder */
function flowName(folder) {
  return folder.match(FLOW_NAME)?.[0] ?? folder;
}

/** @param {Run} run @param {Root} root */
function hasEnded(run, root) {
  return root.ends.has(run.at);
}

/** @param {string} file @param {Run | null} run @param {string[]} args */
function start(file, run, args) {
  const [mode] = args;
  if (args.length !== 1 || !MODES.includes(/** @type {Mode} */ (mode))) misuse("start takes one mode, auto or interactive");
  const root = readFlowRoot();
  const own = flowName(path.basename(FLOW));
  if (run && flowName(run.flow) !== own) refuse(`this folder holds a run of ${run.flow}: give ${own} its own task folder`);
  if (run && !hasEnded(run, root)) return say(`resumed at ${run.at}, keeping mode ${run.mode}`);
  saveRun(file, { flow: own, mode: /** @type {Mode} */ (mode), at: root.first, route: [], sha: null });
  say(`started at ${root.first}`);
}

/** @param {string[]} args @returns {{ outcome: string, sha?: string }} */
function parseRouteArgs(args) {
  const [outcome, flag, sha] = args;
  const plain = args.length === 1;
  const withSha = args.length === 3 && flag === SHA_FLAG;
  if (!outcome || (!plain && !withSha)) misuse(`route takes one outcome, optionally followed by ${SHA_FLAG} <sha>`);
  if (withSha && !SHA.test(sha)) misuse(`pass the commit as ${SHA_FLAG} <7 to 40 hex characters>`);
  return withSha ? { outcome, sha } : { outcome };
}

/** @param {string} file @param {Run | null} run @param {string[]} args */
function route(file, run, args) {
  const { outcome, sha } = parseRouteArgs(args);
  if (!run) refuse("start the run first");
  const root = readFlowRoot();
  if (hasEnded(run, root)) refuse(`the run ended at ${run.at}`);
  const drawn = root.routes.get(run.at);
  if (!drawn) refuse(`the recorded phase ${run.at} is not in the graph`);
  const next = drawn.get(outcome);
  if (next === undefined) refuse(`${outcome} is not a route of ${run.at}: use ${[...drawn.keys()].join(", ")}`);
  run.route.push(sha ? { phase: run.at, outcome, sha } : { phase: run.at, outcome });
  if (sha) run.sha = sha;
  run.at = next;
  saveRun(file, run);
  say(`${outcome} => ${next}`);
}

/** @param {Run | null} run @param {string[]} args */
function show(run, args) {
  if (args.length) misuse("show takes no argument");
  if (!run) refuse("start the run first");
  say(JSON.stringify(run, null, JSON_INDENT));
}

function main() {
  const [folder, command, ...args] = process.argv.slice(2);
  if (!folder || !command) misuse("missing arguments");
  if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) misuse(`not a folder: ${folder}`);
  const file = path.join(folder, STATE_FILE);
  const run = loadRun(file);
  if (command === "start") start(file, run, args);
  else if (command === "route") route(file, run, args);
  else if (command === "show") show(run, args);
  else misuse(`unknown command: ${command}`);
}

main();
