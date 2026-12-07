#!/usr/bin/env node
"use strict";
// Records a run of the flow holding this script in <task-folder>/flow.json, and refuses any outcome its root graph does not draw.
// One caller at a time: two concurrent route calls can both read then both write, and one of them is lost.
const fs = require("node:fs");
const path = require("node:path");
const { readRoot } = require("./custom/flow-graph.cjs");

const USAGE = "usage: flow-state.cjs <task-folder> start <auto|interactive> | route <outcome> [--sha <sha>] | show";
const FLOW = path.resolve(__dirname, "..");
const MODES = ["auto", "interactive"];
const SHA = /^[0-9a-f]{7,40}$/u;

function fail(message, usage = false) {
  process.stderr.write(usage ? `${message}\n${USAGE}\n` : `${message}\n`);
  process.exit(usage ? 2 : 1);
}

function root() {
  const file = path.join(FLOW, "SKILL.md");
  if (!fs.existsSync(file)) fail(`${file}: missing, run the copy inside a flow's scripts folder`);
  const graph = readRoot(fs.readFileSync(file, "utf8"));
  if (graph.problem || !graph.first) fail(`${file}: ${graph.problem ?? "no route from entry"}`);
  return graph;
}

function load(file) {
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fail(`${file} is not valid JSON`);
  }
}

/** Writes beside the file then renames over it, so a reader never sees half a state. */
function save(file, state) {
  const temp = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(temp, `${JSON.stringify(state, null, 2)}\n`);
    fs.renameSync(temp, file);
  } catch (error) {
    fs.rmSync(temp, { force: true });
    fail(`${file}: cannot write, ${error.code ?? error.message}`);
  }
}

const [folder, command, ...rest] = process.argv.slice(2);
if (!folder || !command) fail("missing arguments", true);
if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) fail(`not a folder: ${folder}`, true);
const file = path.join(folder, "flow.json");
const current = load(file);

if (command === "start") {
  if (rest.length !== 1 || !MODES.includes(rest[0])) fail("start takes one mode, auto or interactive", true);
  if (current && !current.end) {
    process.stdout.write(`resumed at ${current.phase}, keeping mode ${current.mode}\n`);
  } else {
    const { first } = root();
    save(file, { flow: path.basename(FLOW), mode: rest[0], phase: first, route: [], sha: null, end: null });
    process.stdout.write(`started at ${first}\n`);
  }
} else if (command === "route") {
  const [outcome, flag, sha] = rest;
  if (!outcome || (rest.length !== 1 && (rest.length !== 3 || flag !== "--sha"))) fail("route takes one outcome, optionally followed by --sha <sha>", true);
  if (sha !== undefined && !SHA.test(sha)) fail("pass the commit as --sha <7 to 40 hex characters>", true);
  if (!current) fail("start the run first");
  if (current.end) fail(`the run ended at ${current.end}`);
  const { routes, phases } = root();
  const drawn = routes.get(current.phase);
  if (!drawn) fail(`the recorded phase ${current.phase} is not in the graph`);
  if (!drawn.has(outcome)) fail(`${outcome} is not a route of ${current.phase}: use ${[...drawn.keys()].join(", ")}`);
  const next = drawn.get(outcome);
  current.route.push(sha ? { phase: current.phase, outcome, sha } : { phase: current.phase, outcome });
  if (sha) current.sha = sha;
  if (phases.has(next)) current.phase = next;
  else [current.phase, current.end] = [null, next];
  save(file, current);
  process.stdout.write(`${outcome} => ${next}\n`);
} else if (command === "show") {
  if (rest.length) fail("show takes no argument", true);
  if (!current) fail("start the run first");
  process.stdout.write(`${JSON.stringify(current, null, 2)}\n`);
} else fail(`unknown command: ${command}`, true);
