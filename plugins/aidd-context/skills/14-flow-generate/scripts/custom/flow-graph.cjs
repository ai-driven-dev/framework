// @ts-check
"use strict";

/**
 * @typedef {(line: number, fix: string) => void} Hit
 * @typedef {{ kind: string | undefined, value: string | undefined, line: number, routes: Map<string | undefined, string> }} GraphNode
 * @typedef {{ from: string, outcome: string | undefined, to: string, line: number }} Edge
 * @typedef {{ nodes: Map<string, GraphNode>, edges: Edge[], start: number, end: number, lines: string[] }} Graph
 * @typedef {{ text: string, files: string[], view: (file: string) => { text: string } }} Context
 * @typedef {{ kind: "skill" | "agent", id: string }} Call
 * @typedef {{ first?: string, routes: Map<string, Map<string, string>>, phases: Set<string>, ends: Set<string>, files: Map<string, string>, problem?: string }} Root
 */

const ID = "([a-z][a-z0-9]*(?:-[a-z0-9]+)*)";
const PHASE_PATH = "actions/[0-9]{2}-[a-z0-9-]+\\.md";
const PHASE = new RegExp(`^${ID}\\["(${PHASE_PATH})"\\]$`, "u");
const STEP = new RegExp(`^${ID}\\["([^"]+)"\\]$`, "u");
const CALL = new RegExp(`^${ID}\\[\\["([^"]+)"\\]\\]$`, "u");
const WAIT = new RegExp(`^${ID}\\(\\("([^"]+)"\\)\\)$`, "u");
// A framework capability is a skill addressed as /plugin:NN-skill, or an agent addressed by its role.
const CAPABILITY = /(?<![\w/@-])(\/?)([a-z0-9]+(?:-[a-z0-9]+)*:\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*)/gu;
const FLOWS = "aidd-orchestrator";
const ROLE = /\b(executor|explorer|reviewer|validator)\b/u;
const ENDPOINT = new RegExp(`^${ID}\\(\\[([^\\]]+)\\]\\)$`, "u");
const EDGE = new RegExp(`^${ID} -->(?:\\|${ID}\\|)? ${ID}$`, "u");
const PHASE_FILE = new RegExp(`^${PHASE_PATH}$`, "u");
const SLOT = /\{\{[^}\n]+\}\}/u;
// The root end a flow reaches on success; every other end stops the run.
const SUCCESS_END = "done";
// A call node names the report it writes as `into <file>.md`, a file of the task folder.
const REPORT = /\binto ([A-Za-z0-9][A-Za-z0-9._-]*\.md)\b/u;
const PHASE_KINDS = { step: STEP, call: CALL, wait: WAIT };
const NAME = "[a-z0-9]+(?:-[a-z0-9]+)*";
// A call node opens with what it calls, so a run can prove it: /plugin:skill or /skill, or <name> agent.
const SKILL_CALL = new RegExp(`^/(?:(${NAME}):)?(${NAME})(?=\\s|$)`, "u");
const AGENT_CALL = new RegExp(`^(${NAME}) agent(?=[\\s,]|$)`, "u");

/** @param {string[]} start @param {Map<string, string[]>} routes */
function reachable(start, routes) {
  const reached = new Set(start);
  for (const id of reached) {
    for (const target of routes.get(id) ?? []) reached.add(target);
  }
  return reached;
}

/**
 * @param {string} text
 * @param {Record<string, RegExp>} kinds
 * @param {Hit} hit
 * @returns {Graph | undefined}
 */
function readGraph(text, kinds, hit) {
  const lines = text.split(/\r?\n/u);
  const start = lines.indexOf("```mermaid");
  const end = lines.indexOf("```", start + 1);
  if (start < 0 || end < 0 || lines[start + 1]?.trim() !== "flowchart TD") {
    hit(1, "write a Mermaid flowchart TD");
    return;
  }
  if (SLOT.test(text)) hit(start + 1, "fill the remaining template slots");

  /** @type {Map<string, GraphNode>} */
  const nodes = new Map();
  /** @type {Edge[]} */
  const edges = [];
  for (let index = start + 2; index < end; index++) {
    const row = lines[index].trim();
    if (!row) continue;
    const edge = EDGE.exec(row);
    if (edge) {
      const [, from, outcome, to] = edge;
      edges.push({ from, outcome, to, line: index + 1 });
      continue;
    }
    const kind = Object.keys(kinds).find((name) => kinds[name].test(row));
    const node = kind ? kinds[kind].exec(row) : ENDPOINT.exec(row);
    if (!node) {
      hit(index + 1, "use a node or edge from the template");
      continue;
    }
    const [, id, value] = node;
    if (nodes.has(id)) hit(index + 1, `declare ${id} only once`);
    else nodes.set(id, { kind, value: kind ? value : undefined, line: index + 1, routes: new Map() });
  }
  return { nodes, edges, start, end, lines };
}

/** @param {Graph} graph @param {boolean} root @param {Hit} hit */
function checkRoutes(graph, root, hit) {
  const { nodes, edges, start } = graph;
  const entry = nodes.get("entry");
  if (!entry || entry.value) hit(start + 1, "declare entry as an endpoint");
  /** @type {Map<string, string[]>} */
  const forward = new Map();
  /** @type {Map<string, string[]>} */
  const backward = new Map();
  for (const { from, outcome, to, line } of edges) {
    const source = nodes.get(from);
    const target = nodes.get(to);
    if (!source || !target) {
      hit(line, "declare both ends of this route");
      continue;
    }
    if (to === "entry" || (from === "entry" && (outcome || !target.value)) || (from !== "entry" && (!source.value || (root && !outcome)))) {
      hit(line, "route from entry to a step, or from a step to its next node");
      continue;
    }
    if (source.routes.has(outcome)) {
      hit(line, `give ${from} only one route for ${outcome ?? "the default"}`);
      continue;
    }
    source.routes.set(outcome, to);
    forward.set(from, [...(forward.get(from) ?? []), to]);
    backward.set(to, [...(backward.get(to) ?? []), from]);
  }
  const terminals = [...nodes].filter(([id, node]) => id !== "entry" && !node.value).map(([id]) => id);
  const fromEntry = reachable(["entry"], forward);
  const toTerminal = reachable(terminals, backward);
  for (const [id, { line }] of nodes) {
    if (!fromEntry.has(id)) hit(line, `make ${id} reachable from entry`);
    if (!toTerminal.has(id)) hit(line, `give ${id} a path to a terminal outcome`);
  }
  return terminals;
}

/** @param {Graph} graph @param {Hit} hit */
function checkSteps(graph, hit) {
  for (const [id, { kind, value, line, routes }] of graph.nodes) {
    const text = value ?? "";
    const named = [...text.matchAll(CAPABILITY)];
    if (kind === "step") for (const [, , ref] of named) hit(line, `draw the call to ${ref} as a call node`);
    const role = kind === "step" && ROLE.exec(text);
    if (role) hit(line, `draw the delegation to the ${role[1]} as a call node`);
    if (kind === "call") {
      if (text.trim() === "") hit(line, `name or describe the capability ${id} calls`);
      for (const [, slash, ref] of named) {
        if (!slash) hit(line, `address ${ref} as /${ref}`);
        if (ref.startsWith(`${FLOWS}:`)) hit(line, "call a skill or an agent, never another flow");
      }
    }
    if (kind === "wait" && (routes.size < 2 || routes.has(undefined))) hit(line, `give ${id} one labeled route per answer, at least two`);
  }
}

/**
 * Reads the root graph as routes: each phase's drawn outcomes and where they lead, the first phase, which nodes are
 * phases, and the ends the routes reach.
 * @param {string} text
 * @returns {Root}
 */
function readRoot(text) {
  /** @type {string[]} */
  const problems = [];
  const graph = readGraph(text, { phase: PHASE }, (line, fix) => problems.push(`line ${line}: ${fix}`));
  if (!graph) return { routes: new Map(), phases: new Set(), ends: new Set(), files: new Map(), problem: problems[0] ?? "no root graph" };
  /** @type {Map<string, Map<string, string>>} */
  const routes = new Map();
  for (const { from, outcome, to } of graph.edges) routes.set(from, (routes.get(from) ?? new Map()).set(outcome ?? "", to));
  const phaseNodes = [...graph.nodes].filter(([, node]) => node.kind === "phase" && node.value);
  const files = new Map(phaseNodes.map(([id, node]) => [id, /** @type {string} */ (node.value)]));
  const phases = new Set(files.keys());
  const ends = new Set([...routes.values()].flatMap((drawn) => [...drawn.values()]).filter((id) => !phases.has(id)));
  return { first: routes.get("entry")?.get(""), routes, phases, ends, files, problem: problems[0] };
}

/** Whether a route to `target` stops the run: any end but the success end. @param {Root} root @param {string | undefined} target */
const stopsAt = (root, target) => target !== undefined && target !== SUCCESS_END && root.ends.has(target);

/** The outcomes of `phase` that stop the run. @param {Root} root @param {string} phase */
const stopOutcomes = (root, phase) => [...(root.routes.get(phase) ?? [])].filter(([, target]) => stopsAt(root, target)).map(([outcome]) => outcome);

/** The command words that route a run out of a phase by one of `outcomes`. @param {string[]} outcomes */
const routeHint = (outcomes) => `route <${outcomes.join("|")}>`;

/** @param {string} text */
const readPhase = (text) => readGraph(text, PHASE_KINDS, () => {});

/**
 * The call nodes a phase draws, in declaration order.
 * @param {string} text
 * @returns {{ text: string, line: number }[]}
 */
function callNodes(text) {
  const graph = readPhase(text);
  if (!graph) return [];
  return [...graph.nodes.values()].filter((node) => node.kind === "call" && node.value).map((node) => ({ text: /** @type {string} */ (node.value), line: node.line }));
}

/**
 * Lists the skill and agent calls a phase draws, in declaration order.
 * @param {string} text
 * @returns {string[]}
 */
function readCalls(text) {
  return callNodes(text).map((node) => node.text);
}

/**
 * What a call node calls, read from how it opens; undefined when it opens with neither form.
 * @param {string} text
 * @returns {Call | undefined}
 */
function callOf(text) {
  const skill = SKILL_CALL.exec(text);
  if (skill) return { kind: "skill", id: skill[1] ? `${skill[1]}:${skill[2]}` : skill[2] };
  const agent = AGENT_CALL.exec(text);
  return agent ? { kind: "agent", id: agent[1] } : undefined;
}

/**
 * The call nodes on every path from the phase entry to `outcome`: a call on only some paths is never required.
 * @param {string} text
 * @param {string} outcome
 * @returns {string[]}
 */
function requiredCalls(text, outcome) {
  const graph = readPhase(text);
  if (!graph || !graph.nodes.has(outcome)) return [];
  /** Whether `outcome` is reached from the phase entry without passing `blocked`. @param {string} [blocked] */
  const reached = (blocked) => {
    /** @type {Map<string, string[]>} */
    const forward = new Map();
    for (const { from, to } of graph.edges) if (to !== blocked) forward.set(from, [...(forward.get(from) ?? []), to]);
    return reachable(["entry"], forward).has(outcome);
  };
  if (!reached()) return [];
  return [...graph.nodes].filter(([id, node]) => node.kind === "call" && node.value && !reached(id)).map(([, node]) => /** @type {string} */ (node.value));
}

/** The report a call node declares it writes, or undefined. @param {string} text */
function reportOf(text) {
  return REPORT.exec(text)?.[1];
}

/** Whether the phase draws a wait for the user. @param {string} text */
function drawsWait(text) {
  return [...(readPhase(text)?.nodes.values() ?? [])].some((node) => node.kind === "wait");
}

/** @param {Context} ctx */
const check = (ctx) => {
  /** @type {{ line: number, fix: string }[]} */
  const hits = [];
  /** @type {Hit} */
  const hit = (line, fix) => hits.push({ line, fix });
  const root = readGraph(ctx.text, { phase: PHASE }, hit);
  if (!root) return hits;
  checkRoutes(root, true, hit);

  const usedFiles = new Set();
  for (const { value: file, line, routes } of root.nodes.values()) {
    if (!file) continue;
    if (usedFiles.has(file)) {
      hit(line, `give ${file} exactly one phase node`);
      continue;
    }
    usedFiles.add(file);
    if (!ctx.files.includes(file)) {
      hit(line, `write the phase action at ${file}`);
      continue;
    }
    /** @type {Hit} */
    const phaseHit = (phaseLine, fix) => hit(line, `${file}:${phaseLine}: ${fix}`);
    const phase = readGraph(ctx.view(file).text, PHASE_KINDS, phaseHit);
    if (!phase) continue;
    const title = phase.lines.slice(0, phase.start).join("\n").trimEnd();
    const rules = phase.lines.slice(phase.end + 1).join("\n").trim();
    if (!/^# [^\n]+$/u.test(title) || (rules && !/^## Rules\n\n- \S[^\n]*(?:\n- \S[^\n]*)*$/u.test(rules))) {
      phaseHit(1, "use a title, the phase Mermaid and optional Rules bullets");
    }
    const outcomes = checkRoutes(phase, false, phaseHit);
    checkSteps(phase, phaseHit);
    if (outcomes.length !== routes.size || outcomes.some((name) => !routes.has(name))) {
      hit(line, `make the terminal IDs in ${file} match its named root routes`);
    }
  }
  for (const file of ctx.files.filter((name) => PHASE_FILE.test(name))) {
    if (!usedFiles.has(file)) hit(root.start + 1, `give ${file} a phase node`);
  }
  return hits;
};

module.exports = Object.assign(check, { SUCCESS_END, readRoot, stopsAt, stopOutcomes, routeHint, reachable, reportOf, readCalls, callNodes, callOf, requiredCalls, drawsWait });
