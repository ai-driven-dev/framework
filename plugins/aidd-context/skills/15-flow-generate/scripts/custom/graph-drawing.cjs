"use strict";
// A reader tells a node's kind by its color, a phase's stage and a call's agent by its frame; none of it routes a run.
const { ENTRY, ROOT_KINDS, readGraph, readRoot, phaseGraphs, stopsAt, stopOutcomes } = require("./flow-graph.cjs");

const ARTIFACT = "fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px";
const ZONE = "fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px";
// The one class each kind of node carries, with its style: what the flow takes and delivers green, its work grey, a skill call blue, an agent call violet, a wait orange, a stop pale.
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
const CLASS_OF_KIND = { phase: "phase", step: "step", wait: "wait" };
// A call runs an agent when its label opens with the agent's name, after at most one word counting them.
const AGENT_CALL = /^(?:[a-z]+ )?([a-z][a-z0-9-]*) agents?\b/u;

/** The agent a node's call runs, or undefined. */
const agentOf = (kind, value) => (kind === "call" ? AGENT_CALL.exec(value)?.[1] : undefined);

/** The class of a node: the entry is the input, a call runs an agent or a skill, an end stops the run when one of `stops`, else succeeds. */
function classOf(id, kind, value, stops) {
  if (id === ENTRY) return "input";
  if (kind === "call") return agentOf(kind, value) ? "agent" : "skill";
  if (kind) return CLASS_OF_KIND[kind];
  return stops.has(id) ? "stop" : "success";
}

/** The ends that stop the run: the root's, or the outcomes of `phase` when given. */
const stopsOf = (root, phase) => new Set(phase === undefined ? [...root.ends].filter((end) => stopsAt(root, end)) : stopOutcomes(root, phase));

/** Each node carries exactly its kind's class, and each class is the palette's. */
function colorHits(graph, stops) {
  const hits = [];
  for (const [name, { style, line }] of graph.classDefs) {
    if (!Object.hasOwn(PALETTE, name)) hits.push({ line, case: "unknown-class", values: { name } });
    else if (style !== PALETTE[name]) hits.push({ line, case: "off-palette", values: { name, style: PALETTE[name] } });
  }
  for (const [id, { kind, value, line }] of graph.nodes) {
    const expected = classOf(id, kind, value, stops);
    const given = graph.classes.get(id) ?? [];
    if (given.length !== 1 || given[0] !== expected) hits.push({ line, case: "unclassed-node", values: { id, class: expected } });
  }
  for (const name of new Set([...graph.classes.values()].flat())) if (!graph.classDefs.has(name)) hits.push({ line: graph.start + 1, case: "undefined-class", values: { name } });
  return hits;
}

/**
 * Frames are well formed, and each node sits where `place(id, node, frames)` says, given the frames holding it: a hit
 * when they are wrong, false when right, undefined when the node belongs in no frame.
 */
function frameHits(graph, place) {
  const hits = [...graph.frameProblems];
  const held = new Map();
  for (const [id, frame] of graph.frames) {
    if (graph.nodes.has(id)) hits.push({ line: frame.line, case: "frame-clash", values: { id } });
    for (const member of frame.members) held.set(member, [...(held.get(member) ?? []), frame]);
  }
  for (const [id, node] of graph.nodes) {
    const frames = held.get(id) ?? [];
    const hit = place(id, node, frames);
    if (hit) hits.push({ line: node.line, ...hit });
    else if (hit === undefined && frames.length > 0) hits.push({ line: node.line, case: "framed-node", values: { id, frame: frames[0].id } });
  }
  return hits;
}

/** At the root every phase sits in exactly one stage frame. */
const stage = (id, { kind }, frames) => (kind ? frames.length !== 1 && { case: "unframed-phase", values: { id } } : undefined);

/** In a phase every agent call sits in the first frame labelled for its agent, alone with that agent's calls. */
function agentFrame(graph) {
  const labels = [...graph.frames].map(([id, { label }]) => [label, id]).reverse();
  const first = new Map(labels);
  return (id, { kind, value }, frames) => {
    const agent = agentOf(kind, value);
    if (!agent) return undefined;
    const label = `${agent} agent`;
    return (frames.length !== 1 || frames[0].id !== first.get(label)) && { case: "unframed-agent-call", values: { id, label } };
  };
}

/** The drawing findings of a flow folder: its root, then each phase file. */
function check(ctx) {
  const graph = readGraph(ctx.text, ROOT_KINDS);
  if (!graph) return [];
  const root = readRoot(ctx.text);
  const hits = [...colorHits(graph, stopsOf(root)), ...frameHits(graph, stage)];
  for (const { id, file, graph: phase } of phaseGraphs(graph, ctx)) {
    hits.push(...[...colorHits(phase, stopsOf(root, id)), ...frameHits(phase, agentFrame(phase))].map((hit) => ({ file, ...hit })));
  }
  return hits;
}

module.exports = Object.assign(check, { PALETTE, classOf, stopsOf });
