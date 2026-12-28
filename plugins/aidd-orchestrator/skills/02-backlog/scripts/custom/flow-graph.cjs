"use strict";
// A flow is a root graph of phases, each phase file a graph of steps, calls and waits. This reads both and
// checks that a run can only follow a drawn route; the flow runtime reads the same graphs.

const NAME = "[a-z][a-z0-9]*(?:-[a-z0-9]+)*";
const KEBAB = new RegExp(`^${NAME}$`, "u");
const ID = `(${NAME})`;
const PHASE_PATH = "actions/[0-9]{2}-[a-z0-9-]+\\.md";
const KINDS = {
  phase: new RegExp(`^${ID}\\["(${PHASE_PATH})"\\]$`, "u"),
  step: new RegExp(`^${ID}\\["([^"]+)"\\]$`, "u"),
  call: new RegExp(`^${ID}\\[\\["([^"]+)"\\]\\]$`, "u"),
  wait: new RegExp(`^${ID}\\(\\("([^"]+)"\\)\\)$`, "u"),
};
const ROOT_KINDS = { phase: KINDS.phase };
const PHASE_KINDS = { step: KINDS.step, call: KINDS.call, wait: KINDS.wait };
const ENDPOINT = new RegExp(`^${ID}\\(\\[([^\\]]+)\\]\\)$`, "u");
// Mermaid's `&` draws one route to or from each id it joins: `a --> b & c` starts b and c together.
const IDS = `(${NAME}(?: & ${NAME})*)`;
const EDGE = new RegExp(`^${IDS} -->(?:\\|${ID}\\|)? ${IDS}$`, "u");
const PHASE_FILE = new RegExp(`^${PHASE_PATH}$`, "u");
// Rows that only draw the graph for a reader: a class and its style, or a frame around the nodes it declares or names.
const CLASS_DEF = /^classDef ([a-z]+) (\S+)$/u;
const CLASS_ROW = new RegExp(`^class (${NAME}(?:,${NAME})*) ([a-z]+)$`, "u");
// A space before the label keeps a frame from reading as a node to the skill checks.
const FRAME = new RegExp(`^subgraph ${ID} \\["([^"]+)"\\]$`, "u");
const FRAME_END = "end";
const DIRECTION = /^direction (?:TB|TD|BT|RL|LR)$/u;
const MEMBER = new RegExp(`^${ID}$`, "u");
const SLOT = /\{\{[^}\n]+\}\}/u;
// A framework capability is a skill addressed as /plugin:NN-skill, or an agent addressed by its role.
const CAPABILITY = /(?<![\w/@-])(\/?)([a-z0-9]+(?:-[a-z0-9]+)*:\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*)/gu;
const ROLE = /\b(executor|explorer|reviewer|validator)\b/u;
// The root end a flow reaches on success; every other end stops the run.
const SUCCESS_END = "done";
// A node names the report it writes as `into <file>.md`, a file of the task folder.
const REPORT = /\binto ([A-Za-z0-9][A-Za-z0-9._-]*\.md)\b/u;
// A node names a copy it keeps faithful as `<file>.md verbatim into <file>.md`: the second holds the first's text.
const COPY = /\b([A-Za-z0-9][A-Za-z0-9._-]*\.md) verbatim into ([A-Za-z0-9][A-Za-z0-9._-]*\.md)\b/u;
const MODES = ["auto", "interactive"];
const LINE_BREAK = /<br\/>/gu;
const ENTRY = "entry";
const PHASE_RULES = /^## Rules\n\n- \S[^\n]*(?:\n- \S[^\n]*)*$/u;
const FIRST_LINE = 1;
const MIN_WAIT_ROUTES = 2;
const NUMBER_WIDTH = 2;

/** The two-digit number of the phase at `index`, as its file and its heading write it. */
const phaseNumber = (index) => String(index + 1).padStart(NUMBER_WIDTH, "0");
const QUOTED = /^"[^"]*"$/u;

const noHit = () => {};

/** `template` with each `{key}` filled from `values`; a key without a value stays as written. */
const fill = (template, values = {}) => template.replace(/\{(\w+)\}/gu, (whole, key) => (key in values ? values[key] : whole));

/** The ids reachable from `start` through `routes`. @param {string[]} start @param {Map<string, string[]>} routes */
function reachable(start, routes) {
  const reached = new Set(start);
  for (const id of reached) for (const target of routes.get(id) ?? []) reached.add(target);
  return reached;
}

/**
 * Reads `row` into `drawing` and returns true when it only draws: a style, a class, a frame, its end, its direction,
 * or a declared node it names. A row naming an undeclared node draws nothing.
 */
function readDrawing(row, line, drawing, nodes) {
  const { classDefs, classes, frames, open, problems } = drawing;
  const classDef = CLASS_DEF.exec(row);
  const classRow = CLASS_ROW.exec(row);
  const frame = FRAME.exec(row);
  const member = open.length > 0 && MEMBER.exec(row);
  if (classDef) classDefs.set(classDef[1], { style: classDef[2], line });
  else if (classRow && classRow[1].split(",").every((id) => nodes.has(id))) for (const id of classRow[1].split(",")) classes.set(id, [...(classes.get(id) ?? []), classRow[2]]);
  else if (frame) {
    const opened = { id: frame[1], label: frame[2], line, members: [] };
    if (open.length > 0) problems.push({ line, case: "nested-frame", values: { id: open.at(-1).id } });
    if (frames.has(frame[1])) problems.push({ line, case: "frame-clash", values: { id: frame[1] } });
    else frames.set(frame[1], opened);
    open.push(opened);
  } else if (row === FRAME_END) {
    if (!open.pop()) problems.push({ line, case: "stray-end" });
  } else if (member && nodes.has(member[1])) open.at(-1).members.push(member[1]);
  else return open.length > 0 && DIRECTION.test(row);
  return true;
}

/**
 * The nodes and edges of the first mermaid block of `text`, each row read as one of `kinds` or as an endpoint, and
 * what only draws it: `classDefs`, `classes` by node, `frames` with the nodes each holds, and `frameProblems`.
 * `hit(line, case, values)` receives what cannot be read.
 */
function readGraph(text, kinds, hit = noHit) {
  const lines = text.split(/\r?\n/u);
  const start = lines.indexOf("```mermaid");
  const end = lines.indexOf("```", start + 1);
  if (start < 0 || end < 0 || lines[start + 1]?.trim() !== "flowchart TD") {
    hit(FIRST_LINE, "not-flowchart-td");
    return undefined;
  }
  if (SLOT.test(text)) hit(start + 1, "unfilled-slot");
  const nodes = new Map();
  const edges = [];
  const drawing = { classDefs: new Map(), classes: new Map(), frames: new Map(), open: [], problems: [] };
  // Mermaid places in a frame every node its rows name, an edge's ends included.
  const frame = (...ids) => drawing.open.at(-1)?.members.push(...ids);
  for (let index = start + 2; index < end; index++) {
    const row = lines[index].trim();
    if (!row || readDrawing(row, index + 1, drawing, nodes)) continue;
    const edge = EDGE.exec(row);
    if (edge) {
      const [sources, targets] = [edge[1].split(" & "), edge[3].split(" & ")];
      const fan = !edge[2] && sources.length === 1 && targets.length > 1;
      // `&` joins several sources into one unlabeled route, or starts several branches from one source.
      if (!fan && (targets.length > 1 || (edge[2] && sources.length > 1))) hit(index + 1, "misdrawn-fan-out");
      for (const from of sources) for (const to of targets) edges.push({ from, outcome: edge[2], to, line: index + 1, ...(fan && { fan: targets }) });
      frame(...sources, ...targets);
      continue;
    }
    const kind = Object.keys(kinds).find((name) => kinds[name].test(row));
    const node = kind ? kinds[kind].exec(row) : ENDPOINT.exec(row);
    if (!node) hit(index + 1, "unknown-row");
    else if (nodes.has(node[1])) hit(index + 1, "duplicate-node", { id: node[1] });
    else {
      nodes.set(node[1], { kind, value: kind ? node[2].replace(LINE_BREAK, " ") : undefined, label: kind ? undefined : node[2], line: index + 1, routes: new Map() });
      frame(node[1]);
    }
  }
  for (const { id, line } of drawing.open) drawing.problems.push({ line, case: "unclosed-frame", values: { id } });
  const { classDefs, classes, frames, problems: frameProblems } = drawing;
  return { nodes, edges, start, end, lines, classDefs, classes, frames, frameProblems };
}

/** Records each edge as a route of its source and returns the terminal ids. */
function checkRoutes(graph, root, hit) {
  const { nodes, edges, start } = graph;
  const entry = nodes.get(ENTRY);
  if (!entry || entry.value) hit(start + 1, "no-entry");
  const forward = new Map();
  const backward = new Map();
  const fans = new Map();
  for (const { from, outcome, to, line, fan } of edges) {
    const source = nodes.get(from);
    const target = nodes.get(to);
    if (!source || !target) {
      hit(line, "undeclared-end");
      continue;
    }
    if (to === ENTRY || (from === ENTRY && (outcome || !target.value)) || (from !== ENTRY && (!source.value || (root && !outcome)))) {
      hit(line, "misplaced-route");
      continue;
    }
    // The branches of one `&` share their source's route; any other second route for one outcome is ambiguous.
    const branch = fan && fans.get(from)?.line === line;
    if (fan && root && !branch) hit(line, "root-fan-out");
    if (source.routes.has(outcome) && !branch) {
      hit(line, "duplicate-route", { from, outcome: outcome ?? "default" });
      continue;
    }
    if (fan && !branch) fans.set(from, { branches: fan, line });
    source.routes.set(outcome, to);
    forward.set(from, [...(forward.get(from) ?? []), to]);
    backward.set(to, [...(backward.get(to) ?? []), from]);
  }
  // Branches run together, so each must lead by its one route to the same node, where the run waits for all of them.
  const onward = (id) => edges.filter((edge) => edge.from === id && !edge.outcome).map((edge) => edge.to);
  for (const [from, { branches, line }] of root ? [] : fans) {
    const joins = branches.map(onward);
    if (joins.some((to) => to.length !== 1) || new Set(joins.flat()).size !== 1) hit(line, "unjoined-fan-out", { from });
  }
  const terminals = [...nodes].filter(([id, node]) => id !== ENTRY && !node.value).map(([id]) => id);
  const fromEntry = reachable([ENTRY], forward);
  const toTerminal = reachable(terminals, backward);
  for (const [id, { line }] of nodes) {
    if (!fromEntry.has(id)) hit(line, "unreachable", { id });
    if (!toTerminal.has(id)) hit(line, "no-terminal-path", { id });
  }
  return terminals;
}

/** A terminal label, the entry's included, is written quoted, as the Mermaid conventions say. */
function checkLabels(graph, hit) {
  for (const [id, { kind, label, line }] of graph.nodes) if (!kind && !QUOTED.test(label)) hit(line, "unquoted-terminal", { id });
}

/** The root declares the entry, then every phase, then every end, then draws its edges, as the scaffold writes them. */
function checkDeclarationOrder(graph, hit) {
  const rank = (id, node) => (id === ENTRY ? 0 : node.kind ? 1 : 2);
  const declared = [...graph.nodes].map(([id, node]) => ({ rank: rank(id, node), line: node.line }));
  const late = declared.find((node, index) => index > 0 && node.rank < declared[index - 1].rank);
  const lastDeclared = Math.max(...declared.map((node) => node.line));
  const early = graph.edges.find((edge) => edge.line < lastDeclared);
  if (late || early) hit((late ?? early).line, "declaration-order");
}

/** The phase file of the node `id` at `index` among the root's phases. */
const phasePath = (index, id) => `actions/${phaseNumber(index)}-${id}.md`;

/** A phase file is named for its position among the root's phases and for the node that draws it. */
function checkPhaseFiles(graph, hit) {
  const phases = [...graph.nodes].filter(([, node]) => node.kind);
  phases.forEach(([id, { value, line }], index) => {
    if (value !== phasePath(index, id)) hit(line, "phase-file-name", { id, file: phasePath(index, id) });
  });
}

/** A capability belongs in a call node, addressed as a slash command; a phase holds one wait, with one route per answer. */
function checkSteps(graph, hit) {
  let waits = 0;
  for (const [id, { kind, value, line, routes }] of graph.nodes) {
    if (kind === "wait" && ++waits > 1) hit(line, "multiple-waits", { id });
    const text = value ?? "";
    const named = [...text.matchAll(CAPABILITY)];
    if (kind === "step") for (const [, , ref] of named) hit(line, "step-calls-capability", { ref });
    const role = kind === "step" && ROLE.exec(text);
    if (role) hit(line, "step-delegates", { role: role[1] });
    if (kind === "call") for (const [, slash, ref] of named) if (!slash) hit(line, "unaddressed-capability", { ref });
    if (kind !== "wait") for (const mode of MODES) if (routes.has(mode)) hit(line, "mode-off-wait", { id });
    if (kind === "wait" && (routes.size < MIN_WAIT_ROUTES || routes.has(undefined))) hit(line, "wait-routes", { id });
  }
}

/**
 * The root graph as routes: each phase's outcomes and where they lead, the first phase, the phase files, and the
 * ends the routes reach. `problem` is the first thing the graph could not be read as.
 */
function readRoot(text) {
  const problems = [];
  const graph = readGraph(text, ROOT_KINDS, (line, problem, values) => problems.push({ line, case: problem, values }));
  if (!graph) return { routes: new Map(), phases: new Set(), ends: new Set(), files: new Map(), problem: problems[0] };
  const routes = new Map();
  for (const { from, outcome, to } of graph.edges) routes.set(from, (routes.get(from) ?? new Map()).set(outcome ?? "", to));
  const files = new Map([...graph.nodes].filter(([, node]) => node.kind === "phase").map(([id, node]) => [id, node.value]));
  const phases = new Set(files.keys());
  const ends = new Set([...routes.values()].flatMap((drawn) => [...drawn.values()]).filter((id) => !phases.has(id)));
  return { first: routes.get(ENTRY)?.get(""), routes, phases, ends, files, problem: problems[0] };
}

/** Whether a route to `target` stops the run: any end but the success end. */
const stopsAt = (root, target) => target !== undefined && target !== SUCCESS_END && root.ends.has(target);

/** The outcomes of `phase` that stop the run. */
const stopOutcomes = (root, phase) => [...(root.routes.get(phase) ?? [])].filter(([, target]) => stopsAt(root, target)).map(([outcome]) => outcome);

/** The phases with no outcome that stops the run. */
const stoplessPhases = (root) => [...root.phases].filter((phase) => stopOutcomes(root, phase).length === 0);

/** What keeps a drawn root from being run: no success end, or a phase with no outcome that stops the run. */
const incompleteness = (root) => [
  ...(root.ends.has(SUCCESS_END) ? [] : [{ case: "no-success-end", values: { end: SUCCESS_END } }]),
  ...stoplessPhases(root).map((phase) => ({ case: "stopless-phase", values: { phase }, phase })),
];

/** The command words that route a run out of a phase by one of `outcomes`. */
const routeHint = (outcomes) => (outcomes.length === 1 ? `route ${outcomes[0]}` : `route <${outcomes.join("|")}>`);

/** The report a node label declares it writes, or undefined. */
const reportOf = (label) => REPORT.exec(label)?.[1];

/** The `[original, copy]` pair a node label declares, or undefined. */
const copyOf = (label) => COPY.exec(label)?.slice(1);

/** The labeled nodes of a phase file, in declaration order. */
function readNodes(text) {
  const graph = readGraph(text, PHASE_KINDS);
  return graph ? [...graph.nodes.values()].filter((node) => node.value) : [];
}

/** The reports a phase file's nodes declare, in declaration order. */
const declaredReports = (text) => readNodes(text).flatMap((node) => reportOf(node.value) ?? []);

/** The copies a phase file's nodes declare, in declaration order. */
const declaredCopies = (text) => readNodes(text).map((node) => copyOf(node.value)).filter(Boolean);

/** The ids every path from the entry to `outcome` passes: blocking one of them cuts the outcome off, and blocking a branch blocks its whole `&` group. */
function passedOnEveryPath(graph, outcome) {
  const reached = (blocked) => {
    const forward = new Map();
    for (const { from, to, fan } of graph.edges) if (to !== blocked && !fan?.includes(blocked)) forward.set(from, [...(forward.get(from) ?? []), to]);
    return reachable([ENTRY], forward).has(outcome);
  };
  return new Set([...graph.nodes.keys()].filter((id) => reached() && !reached(id)));
}

/** The waits of a phase file, by label, and those every path to `outcome` crosses: that outcome needs their answer. */
function waitsOf(text, outcome) {
  const graph = readGraph(text, PHASE_KINDS);
  if (!graph) return { all: [], before: [] };
  const waits = [...graph.nodes].filter(([, node]) => node.kind === "wait");
  const passed = outcome === undefined ? new Set() : passedOnEveryPath(graph, outcome);
  return { all: waits.map(([, node]) => node.value), before: waits.filter(([id]) => passed.has(id)).map(([, node]) => node.value) };
}

/** The node a wait's answer leads to in a phase graph: its id, and its label when it is a step rather than an outcome of the phase. */
function answerTarget(text, wait, answer) {
  const graph = readGraph(text, PHASE_KINDS);
  const [id] = [...(graph?.nodes ?? [])].find(([, node]) => node.kind === "wait" && node.value === wait) ?? [];
  const edge = graph?.edges.find((e) => e.from === id && e.outcome === answer);
  return edge && { id: edge.to, step: graph.nodes.get(edge.to)?.value };
}

/** The phase graphs the root draws, read once per file that is present. */
function phaseGraphs(root, ctx, hitIn = () => noHit) {
  const seen = new Set();
  return [...root.nodes].flatMap(([id, node]) => {
    const file = node.value;
    if (!file || seen.has(file)) return [];
    seen.add(file);
    const graph = ctx.files.includes(file) ? readGraph(ctx.view(file).text, PHASE_KINDS, hitIn(file)) : undefined;
    return graph ? [{ id, node, file, graph }] : [];
  });
}

/** The findings of a flow folder: its root graph, then each phase file against the routes the root draws. */
function check(ctx) {
  const hits = [];
  const hitIn = (file) => (line, problem, values) => hits.push({ file, line, case: problem, values });
  const hit = hitIn();
  const root = readGraph(ctx.text, ROOT_KINDS, hit);
  if (!root) return hits;
  checkRoutes(root, true, hit);
  checkLabels(root, hit);
  checkDeclarationOrder(root, hit);
  checkPhaseFiles(root, hit);
  const drawn = readRoot(ctx.text);
  if (!drawn.problem) for (const { case: problem, values, phase } of incompleteness(drawn)) hit(phase ? root.nodes.get(phase).line : root.start + 1, problem, values);
  const used = new Set();
  for (const { value: file, line } of root.nodes.values()) {
    if (!file) continue;
    if (used.has(file)) hit(line, "duplicate-phase", { file });
    else if (!ctx.files.includes(file)) hit(line, "missing-phase", { file });
    used.add(file);
  }
  for (const { node, file, graph } of phaseGraphs(root, ctx, hitIn)) {
    const phaseHit = hitIn(file);
    const title = graph.lines.slice(0, graph.start).join("\n").trimEnd();
    const number = /^actions\/(\d\d)-/u.exec(file)[1];
    const rules = graph.lines.slice(graph.end + 1).join("\n").trim();
    if (!new RegExp(`^# ${number} - \\S[^\\n]*$`, "u").test(title) || (rules && !PHASE_RULES.test(rules))) phaseHit(FIRST_LINE, "phase-shape");
    const outcomes = checkRoutes(graph, false, phaseHit);
    checkLabels(graph, phaseHit);
    checkSteps(graph, phaseHit);
    if (outcomes.length !== node.routes.size || outcomes.some((name) => !node.routes.has(name))) hit(node.line, "outcome-mismatch", { file });
    // The run needs a declared report on every route that leaves its phase, so no path to one may skip the node declaring it.
    for (const [outcome, target] of node.routes) {
      if (stopsAt(drawn, target)) continue;
      const passed = passedOnEveryPath(graph, outcome);
      for (const [id, { value, line }] of graph.nodes) if (value && reportOf(value) && !passed.has(id)) phaseHit(line, "conditional-report", { id, outcome, report: reportOf(value) });
    }
  }
  for (const file of ctx.files.filter((name) => PHASE_FILE.test(name))) if (!used.has(file)) hit(root.start + 1, "orphan-phase", { file });
  return hits;
}

module.exports = Object.assign(check, { SUCCESS_END, ROOT_KINDS, PHASE_KINDS, readGraph, readRoot, phaseGraphs, readNodes, waitsOf, answerTarget, declaredReports, declaredCopies, reportOf, stopsAt, stopOutcomes, incompleteness, routeHint, fill, MODES, ENTRY, KEBAB, phasePath, phaseNumber });
