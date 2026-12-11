// @ts-check
"use strict";

/**
 * @typedef {(line: number, problem: string, values?: Record<string, string>) => void} Hit
 * @typedef {{ kind: string | undefined, value: string | undefined, line: number, routes: Map<string | undefined, string> }} GraphNode
 * @typedef {{ from: string, outcome: string | undefined, to: string, dotted: boolean, line: number }} Edge
 * @typedef {{ style: string, line: number }} ClassDef
 * @typedef {{ line: number }} Box A labeled group of nodes, drawn only: it changes no route.
 * @typedef {{ nodes: Map<string, GraphNode>, edges: Edge[], boxes: Map<string, Box>, classDefs: Map<string, ClassDef>, classes: Map<string, string[]>, start: number, end: number, lines: string[] }} Graph
 * @typedef {{ text: string, files: string[], view: (file: string) => { text: string } }} Context
 * @typedef {{ line: number, case: string, values?: Record<string, string> }} Finding A case of this check, worded by the contract.
 * @typedef {{ first?: string, routes: Map<string, Map<string, string>>, phases: Set<string>, ends: Set<string>, files: Map<string, string>, problem?: Finding }} Root
 */

const NAME = "[a-z][a-z0-9]*(?:-[a-z0-9]+)*";
const ID = `(${NAME})`;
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
// A route is solid, or dotted when it stops the run; both route the same way.
const EDGE = new RegExp(`^${ID} (-->|-\\.->)(?:\\|${ID}\\|)? ${ID}$`, "u");
const DOTTED = "-.->";
const PHASE_FILE = new RegExp(`^${PHASE_PATH}$`, "u");
const SLOT = /\{\{[^}\n]+\}\}/u;
// The root end a flow reaches on success; every other end stops the run.
const SUCCESS_END = "done";
// A call node names the report it writes as `into <file>.md`, a file of the task folder.
const REPORT = /\binto ([A-Za-z0-9][A-Za-z0-9._-]*\.md)\b/u;
const PHASE_KINDS = { step: STEP, call: CALL, wait: WAIT };
const CLASS_DEF = /^classDef ([a-z]+) (\S+)$/u;
const CLASS = new RegExp(`^class (${NAME}(?:,${NAME})*) ([a-z]+)$`, "u");
// A box groups the nodes declared between its subgraph row and its end row, laid out in one direction.
const BOX = new RegExp(`^subgraph ${ID}\\["[^"]+"\\]$`, "u");
const BOX_END = "end";
const BOX_DIRECTION = /^direction (?:TB|LR)$/u;
// A long label breaks across lines here; whoever reads it gets one line.
const LINE_BREAK = /<br\/>/gu;
const ARTIFACT = "fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px";
const ZONE = "fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px";
const CLASS_OF_KIND = { phase: "phase", step: "step", wait: "wait" };
// A call delegates to an agent when its label starts with the agent's name, else it runs a skill.
const AGENT_CALL = /^[a-z][a-z0-9-]* agent\b/u;
// The one class each kind of node carries, with its style: what the flow takes and delivers green, its work grey, a skill call blue, an agent call violet, a wait orange, a stop pale.
/** @type {Readonly<Record<string, string>>} */
const PALETTE = {
  input: ARTIFACT,
  success: ARTIFACT,
  phase: ZONE,
  step: ZONE,
  skill: "fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px",
  agent: "fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px",
  wait: "fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px",
  stop: "fill:#F8FAFC,stroke:#94A3B8,color:#334155",
};

/** A hit sink for a reader that needs the graph, not its problems. @type {Hit} */
const ignore = () => {};

/** @param {string[]} start @param {Map<string, string[]>} routes */
function reachable(start, routes) {
  const reached = new Set(start);
  for (const id of reached) {
    for (const target of routes.get(id) ?? []) reached.add(target);
  }
  return reached;
}

/**
 * Reads a box row: opens a box, closes the innermost open one, or sets an open box's direction.
 * @param {string} row @param {number} line @param {Map<string, Box>} boxes @param {string[]} open the open boxes, innermost last @param {Hit} hit
 * @returns {boolean} whether the row is a box row
 */
function readBoxRow(row, line, boxes, open, hit) {
  const box = BOX.exec(row);
  if (box) {
    const [, id] = box;
    if (boxes.has(id)) hit(line, "box-clash", { id });
    else boxes.set(id, { line });
    open.push(id);
    return true;
  }
  if (row === BOX_END) {
    if (!open.pop()) hit(line, "stray-end");
    return true;
  }
  return open.length > 0 && BOX_DIRECTION.test(row);
}

/**
 * @param {string} text
 * @param {Record<string, RegExp>} kinds
 * @param {Hit} [hit]
 * @returns {Graph | undefined}
 */
function readGraph(text, kinds, hit = ignore) {
  const lines = text.split(/\r?\n/u);
  const start = lines.indexOf("```mermaid");
  const end = lines.indexOf("```", start + 1);
  if (start < 0 || end < 0 || lines[start + 1]?.trim() !== "flowchart TD") {
    hit(1, "not-flowchart-td");
    return;
  }
  if (SLOT.test(text)) hit(start + 1, "unfilled-slot");

  /** @type {Map<string, GraphNode>} */
  const nodes = new Map();
  /** @type {Edge[]} */
  const edges = [];
  /** @type {Map<string, ClassDef>} */
  const classDefs = new Map();
  /** @type {Map<string, string[]>} */
  const classes = new Map();
  /** @type {Map<string, Box>} */
  const boxes = new Map();
  /** @type {string[]} */
  const open = [];
  for (let index = start + 2; index < end; index++) {
    const row = lines[index].trim();
    if (!row || readBoxRow(row, index + 1, boxes, open, hit)) continue;
    const classDef = CLASS_DEF.exec(row);
    if (classDef) {
      classDefs.set(classDef[1], { style: classDef[2], line: index + 1 });
      continue;
    }
    const classRow = CLASS.exec(row);
    if (classRow) {
      const [, ids, name] = classRow;
      for (const id of ids.split(",")) classes.set(id, [...(classes.get(id) ?? []), name]);
      continue;
    }
    const edge = EDGE.exec(row);
    if (edge) {
      const [, from, arrow, outcome, to] = edge;
      edges.push({ from, outcome, to, dotted: arrow === DOTTED, line: index + 1 });
      continue;
    }
    const kind = Object.keys(kinds).find((name) => kinds[name].test(row));
    const node = kind ? kinds[kind].exec(row) : ENDPOINT.exec(row);
    if (!node) {
      hit(index + 1, "unknown-row");
      continue;
    }
    const [, id, value] = node;
    if (nodes.has(id)) hit(index + 1, "duplicate-node", { id });
    else nodes.set(id, { kind, value: kind ? value.replace(LINE_BREAK, " ") : undefined, line: index + 1, routes: new Map() });
  }
  for (const id of open) hit(/** @type {Box} */ (boxes.get(id)).line, "unclosed-box", { id });
  for (const [id, { line }] of boxes) if (nodes.has(id)) hit(line, "box-clash", { id });
  return { nodes, edges, boxes, classDefs, classes, start, end, lines };
}

/** @param {Graph} graph @param {boolean} root @param {Hit} hit */
function checkRoutes(graph, root, hit) {
  const { nodes, edges, start } = graph;
  const entry = nodes.get("entry");
  if (!entry || entry.value) hit(start + 1, "no-entry");
  /** @type {Map<string, string[]>} */
  const forward = new Map();
  /** @type {Map<string, string[]>} */
  const backward = new Map();
  for (const { from, outcome, to, line } of edges) {
    const source = nodes.get(from);
    const target = nodes.get(to);
    if (!source || !target) {
      hit(line, "undeclared-end");
      continue;
    }
    if (to === "entry" || (from === "entry" && (outcome || !target.value)) || (from !== "entry" && (!source.value || (root && !outcome)))) {
      hit(line, "misplaced-route");
      continue;
    }
    if (source.routes.has(outcome)) {
      if (outcome === undefined) hit(line, "duplicate-default-route", { from });
      else hit(line, "duplicate-route", { from, outcome });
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
    if (!fromEntry.has(id)) hit(line, "unreachable", { id });
    if (!toTerminal.has(id)) hit(line, "no-terminal-path", { id });
  }
  return terminals;
}

/** @param {Graph} graph @param {Hit} hit */
function checkSteps(graph, hit) {
  for (const [id, { kind, value, line, routes }] of graph.nodes) {
    const text = value ?? "";
    const named = [...text.matchAll(CAPABILITY)];
    if (kind === "step") for (const [, , ref] of named) hit(line, "step-calls-capability", { ref });
    const role = kind === "step" && ROLE.exec(text);
    if (role) hit(line, "step-delegates", { role: role[1] });
    if (kind === "call") {
      if (text.trim() === "") hit(line, "unnamed-call", { id });
      for (const [, slash, ref] of named) {
        if (!slash) hit(line, "unaddressed-capability", { ref });
        if (ref.startsWith(`${FLOWS}:`)) hit(line, "calls-flow");
      }
    }
    if (kind === "wait" && (routes.size < 2 || routes.has(undefined))) hit(line, "wait-routes", { id });
  }
}

/**
 * Reads the root graph as routes: each phase's drawn outcomes and where they lead, the first phase, which nodes are
 * phases, and the ends the routes reach.
 * @param {string} text
 * @returns {Root}
 */
function readRoot(text) {
  /** @type {Finding[]} */
  const problems = [];
  const graph = readGraph(text, { phase: PHASE }, (line, problem, values) => problems.push({ line, case: problem, values }));
  if (!graph) return { routes: new Map(), phases: new Set(), ends: new Set(), files: new Map(), problem: problems[0] };
  /** @type {Map<string, Map<string, string>>} */
  const routes = new Map();
  for (const { from, outcome, to } of graph.edges) routes.set(from, (routes.get(from) ?? new Map()).set(outcome ?? "", to));
  const phaseNodes = [...graph.nodes].filter(([, node]) => node.kind === "phase" && node.value);
  const files = new Map(phaseNodes.map(([id, node]) => [id, /** @type {string} */ (node.value)]));
  const phases = new Set(files.keys());
  const ends = new Set([...routes.values()].flatMap((drawn) => [...drawn.values()]).filter((id) => !phases.has(id)));
  return { first: routes.get("entry")?.get(""), routes, phases, ends, files, problem: problems[0] };
}

/**
 * The class a node carries: the flow's entry is its input, a root phase is a phase, a call is an agent or a skill call
 * by its label, another phase step keeps its kind, and an end stops the run when it is one of `stops`, else succeeds.
 * @param {string} id @param {string | undefined} kind @param {Set<string>} stops @param {string} [label]
 */
function classOf(id, kind, stops, label = "") {
  if (id === "entry") return "input";
  if (kind === "call") return AGENT_CALL.test(label) ? "agent" : "skill";
  if (kind) return CLASS_OF_KIND[/** @type {keyof typeof CLASS_OF_KIND} */ (kind)];
  return stops.has(id) ? "stop" : "success";
}

/** Whether a route to `target` stops the run: any end but the success end. @param {Root} root @param {string | undefined} target */
const stopsAt = (root, target) => target !== undefined && target !== SUCCESS_END && root.ends.has(target);

/** The outcomes of `phase` that stop the run. @param {Root} root @param {string} phase */
const stopOutcomes = (root, phase) => [...(root.routes.get(phase) ?? [])].filter(([, target]) => stopsAt(root, target)).map(([outcome]) => outcome);

/** The ends that stop the run: the root's, or the outcomes of `phase` when given. @param {Root} root @param {string} [phase] */
const stopsOf = (root, phase) => new Set(phase === undefined ? [...root.ends].filter((end) => stopsAt(root, end)) : stopOutcomes(root, phase));

/** The phases with no outcome that stops the run. @param {Root} root */
const stoplessPhases = (root) => [...root.phases].filter((phase) => stopOutcomes(root, phase).length === 0);

/** The command words that route a run out of a phase by one of `outcomes`. @param {string[]} outcomes */
const routeHint = (outcomes) => `route <${outcomes.join("|")}>`;

/**
 * Lists the skill and agent calls a phase draws, in declaration order.
 * @param {string} text
 * @returns {string[]}
 */
function readCalls(text) {
  const graph = readGraph(text, PHASE_KINDS);
  if (!graph) return [];
  return [...graph.nodes.values()].filter((node) => node.kind === "call" && node.value).map((node) => /** @type {string} */ (node.value));
}

/**
 * The call nodes on every path from the phase entry to `outcome`: a call on only some paths is never required.
 * @param {string} text
 * @param {string} outcome
 * @returns {string[]}
 */
function requiredCalls(text, outcome) {
  const graph = readGraph(text, PHASE_KINDS);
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

/**
 * Each phase the root graph draws, read from its file: once per file, and only when the file is present.
 * @param {Graph} root @param {Context} ctx @param {(file: string) => Hit} [hitIn] where the problems of a phase file go
 * @returns {{ id: string, node: GraphNode, file: string, graph: Graph }[]}
 */
function phaseGraphs(root, ctx, hitIn = () => ignore) {
  const seen = new Set();
  return [...root.nodes].flatMap(([id, node]) => {
    const file = node.value;
    if (!file || seen.has(file)) return [];
    seen.add(file);
    const graph = ctx.files.includes(file) ? readGraph(ctx.view(file).text, PHASE_KINDS, hitIn(file)) : undefined;
    return graph ? [{ id, node, file, graph }] : [];
  });
}

/** @param {Context} ctx */
const check = (ctx) => {
  /** @type {{ file?: string, line: number, case: string, values?: Record<string, string> }[]} */
  const hits = [];
  /** @type {(file?: string) => Hit} */
  const hitIn = (file) => (line, problem, values) => hits.push({ file, line, case: problem, values });
  const hit = hitIn();
  const root = readGraph(ctx.text, { phase: PHASE }, hit);
  if (!root) return hits;
  checkRoutes(root, true, hit);

  const usedFiles = new Set();
  for (const { value: file, line } of root.nodes.values()) {
    if (!file) continue;
    if (usedFiles.has(file)) hit(line, "duplicate-phase", { file });
    else if (!ctx.files.includes(file)) hit(line, "missing-phase", { file });
    usedFiles.add(file);
  }
  for (const { node, file, graph: phase } of phaseGraphs(root, ctx, hitIn)) {
    const phaseHit = hitIn(file);
    const title = phase.lines.slice(0, phase.start).join("\n").trimEnd();
    const rules = phase.lines.slice(phase.end + 1).join("\n").trim();
    if (!/^# [^\n]+$/u.test(title) || (rules && !/^## Rules\n\n- \S[^\n]*(?:\n- \S[^\n]*)*$/u.test(rules))) {
      phaseHit(1, "phase-shape");
    }
    const outcomes = checkRoutes(phase, false, phaseHit);
    checkSteps(phase, phaseHit);
    if (outcomes.length !== node.routes.size || outcomes.some((name) => !node.routes.has(name))) {
      hit(node.line, "outcome-mismatch", { file });
    }
  }
  for (const file of ctx.files.filter((name) => PHASE_FILE.test(name))) {
    if (!usedFiles.has(file)) hit(root.start + 1, "orphan-phase", { file });
  }
  return hits;
};

module.exports = Object.assign(check, { SUCCESS_END, PALETTE, PHASE, PHASE_KINDS, CAPABILITY, readGraph, phaseGraphs, classOf, readRoot, stopsAt, stopOutcomes, stopsOf, stoplessPhases, routeHint, reachable, reportOf, readCalls, requiredCalls });
