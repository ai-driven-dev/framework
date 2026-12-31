"use strict";
// Draws each flow in the guide from the graphs that flow runs on, so the picture cannot drift from the skill.
const fs = require("node:fs");
const path = require("node:path");
const { readOrNull } = require("../read-or-null.cjs");
const { readGraph, readRoot, ROOT_KINDS, PHASE_KINDS, ENTRY, SUCCESS_END } = require("../../../plugins/aidd-context/skills/15-flow-generate/scripts/custom/flow-graph.cjs");

const GUIDE = "docs/GUIDES.md";
const FLOWS = "plugins/aidd-orchestrator/skills";
// The end every phase may stop at: drawn once per phase, it would hide the journey.
const STOPPED = "stopped";
const COMMAND = /\/[a-z0-9-]+:\d{2}-[a-z0-9-]+/gu;
const AGENT = /^([a-z]+ agent) (.+)$/u;
const REPORT = /(?:, or none,)? into \S+\.md$/u;
const LENS = /\bas ([a-z]+)\b/u;
const APPROVAL = /^Wait for (.+) approval$/u;
const PLACE = /<!--flow:([a-z0-9-]+):start-->/gu;
// What fits the width GitHub gives a page, at a readable size.
const ACROSS = 3;
const LAYOUT = '%%{init: {"flowchart": {"wrappingWidth": 230, "rankSpacing": 34, "nodeSpacing": 22}}}%%';
const STYLES = [
  "classDef skill fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px",
  "classDef skillOpt fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-dasharray:5 4",
  "classDef agent fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px",
  "classDef agentOpt fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-dasharray:5 4",
  "classDef you fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px",
  "classDef step fill:#F1F5F9,stroke:#64748B,color:#0F172A",
  "classDef ends fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px",
];

const words = (id) => id.replaceAll("-", " ");
const titled = (id) => words(id).replace(/^./u, (first) => first.toUpperCase());

/** The nodes reached from `start`, crossing only nodes `crosses` accepts. */
function reach(graph, start, crosses) {
  const reached = new Set();
  const open = [start];
  while (open.length > 0) {
    const from = open.pop();
    for (const edge of graph.edges.filter((e) => e.from === from && !reached.has(e.to))) {
      reached.add(edge.to);
      if (crosses(edge.to)) open.push(edge.to);
    }
  }
  return reached;
}

/** Whether a run can go forward from the phase without passing `id`, or any branch started with it. */
function isOptional(graph, id, goesOn) {
  const group = graph.edges.find((edge) => edge.fan?.includes(id))?.fan ?? [id];
  return [...reach(graph, ENTRY, (at) => !group.includes(at))].some(goesOn);
}

/** An agent is named, then what it runs; one that runs no skill first says what it does. */
function callLabel(value) {
  const [, agent, task] = AGENT.exec(value) ?? [undefined, undefined, value];
  const commands = [...new Set(value.match(COMMAND))];
  const [clause] = task.split(",");
  const own = agent && !clause.includes("/aidd-") ? clause.replace(REPORT, "") : undefined;
  const lens = LENS.exec(value)?.[1];
  return [agent && `<b>${agent}</b>`, own, ...commands, lens && `as ${lens}`].filter(Boolean).join("<br/>");
}

function drawNode(graph, phase, id, goesOn) {
  const { kind, value } = graph.nodes.get(id);
  const name = `${phase}-${id}`;
  if (kind === "wait") return `${name}(["${value.replace(APPROVAL, "You approve the $1")}"]):::you`;
  if (kind === "step") return `${name}["${value.replace(REPORT, "")}"]:::step`;
  return `${name}["${callLabel(value)}"]:::${AGENT.test(value) ? "agent" : "skill"}${isOptional(graph, id, goesOn) ? "Opt" : ""}`;
}

/** A phase as a frame around its calls and approvals, or around its own steps when it calls nothing. */
function drawPhase(text, phase, index, setbacks) {
  const graph = readGraph(text, PHASE_KINDS);
  const ids = [...graph.nodes.keys()];
  const kindOf = (id) => graph.nodes.get(id).kind;
  const goesOn = (id) => id !== ENTRY && !kindOf(id) && !setbacks.has(id);
  // A step with several ways on only sorts the run: the ways it opens are what a reader needs.
  const single = (id) => graph.edges.filter((edge) => edge.from === id && !setbacks.has(edge.to)).length === 1;
  const calls = ids.some((id) => kindOf(id) === "call");
  const shown = ids.filter((id) => ["call", "wait"].includes(kindOf(id)) || (!calls && kindOf(id) === "step" && single(id)));
  const links = shown.flatMap((from) => {
    const next = reach(graph, from, (id) => !shown.includes(id));
    return shown.filter((to) => next.has(to) && ids.indexOf(to) > ids.indexOf(from)).map((to) => [from, to]);
  });
  const depth = new Map();
  for (const id of shown) depth.set(id, 1 + Math.max(0, ...links.filter(([, to]) => to === id).map(([from]) => depth.get(from))));
  const direction = Math.max(...depth.values()) > ACROSS ? "TB" : "LR";
  return [`subgraph ${phase} ["${index + 1}. ${titled(phase)}"]`, `  direction ${direction}`, ...shown.map((id) => `  ${drawNode(graph, phase, id, goesOn)}`), ...links.map(([from, to]) => `  ${phase}-${from} --> ${phase}-${to}`), "end"];
}

function drawFlow(dir) {
  const text = fs.readFileSync(path.join(dir, "SKILL.md"), "utf8");
  const root = readRoot(text);
  const { nodes } = readGraph(text, ROOT_KINDS);
  const phases = [...root.phases];
  const ends = [...root.ends].filter((end) => end !== STOPPED);
  const endpoint = (id) => `${id}([${nodes.get(id).label}]):::ends`;
  const frames = phases.map((phase, index) => {
    const setbacks = new Set([...root.routes.get(phase)].filter(([, to]) => to === STOPPED || phases.slice(0, index).includes(to)).map(([outcome]) => outcome));
    return drawPhase(fs.readFileSync(path.join(dir, root.files.get(phase)), "utf8"), phase, index, setbacks);
  });
  const routes = phases.flatMap((phase, index) => {
    const onward = phases[index + 1] ?? SUCCESS_END;
    const others = new Map();
    for (const [outcome, to] of root.routes.get(phase)) if (![onward, STOPPED].includes(to)) others.set(to, [...(others.get(to) ?? []), words(outcome)]);
    return [`${phase} --> ${onward}`, ...[...others].map(([to, outcomes]) => `${phase} -. "${outcomes.join(", ")}" .-> ${to}`)];
  });
  // Declared last phase first: Mermaid's layout then keeps the phases in order in spite of the ways back.
  const rows = [endpoint(ENTRY), ...frames.reverse().flat(), ...ends.map(endpoint), `${ENTRY} --> ${root.first}`, ...routes, ...STYLES, ...phases.map((phase) => `style ${phase} fill:none,stroke:#8c959f`)];
  return ["```mermaid", LAYOUT, "flowchart TD", ...rows.map((row) => `  ${row}`), "```"].join("\n");
}

module.exports = {
  name: "flow-guides",
  watch: [GUIDE, `${FLOWS}/**`],
  run({ root, write }) {
    const file = path.join(root, GUIDE);
    const before = readOrNull(file, "utf8");
    if (before === null) return [];
    const base = path.join(root, FLOWS);
    const flows = fs.existsSync(base) ? fs.readdirSync(base).filter((name) => fs.existsSync(path.join(base, name, "SKILL.md"))).sort() : [];
    const places = [...before.matchAll(PLACE)].map(([, name]) => name);
    const missing = flows.filter((flow) => !places.includes(flow));
    const gone = places.filter((place) => !flows.includes(place));
    if (missing.length > 0 || gone.length > 0) return [{ problem: `${GUIDE} disagrees with ${FLOWS}/. No <!--flow:<name>:start--> place: ${missing.join(", ") || "none"}. No flow: ${gone.join(", ") || "none"}` }];
    const text = flows.reduce((guide, flow) => {
      const place = new RegExp(`(<!--flow:${flow}:start-->)[\\s\\S]*?(<!--flow:${flow}:end-->)`, "u");
      if (!place.test(guide)) throw new Error(`marker <!--flow:${flow}:end--> not found`);
      return guide.replace(place, (_, open, close) => `${open}\n\n${drawFlow(path.join(base, flow))}\n\n${close}`);
    }, before);
    if (text === before) return [];
    if (write) fs.writeFileSync(file, text);
    return [GUIDE];
  },
};
