"use strict";
// A reader takes in a graph at a glance; the detail goes to the phase's Rules, which the run has the model read before its calls.
const { ROOT_KINDS, readGraph, phaseGraphs } = require("./flow-graph.cjs");

// The caps the sdlc flow, the reference, holds: its longest label has 19 words, its largest phase 12 nodes.
const MAX_LABEL_WORDS = 20;
const MAX_PHASE_NODES = 12;

/** The words of a node's label: its step, call or wait text, or its quoted terminal label. */
const wordsOf = ({ value, label }) => (value ?? label.replace(/^"|"$/gu, "")).trim().split(/\s+/u).length;

/** Each label of `graph` over the word cap. */
const longLabels = (graph) => [...graph.nodes].filter(([, node]) => wordsOf(node) > MAX_LABEL_WORDS).map(([id, { line }]) => ({ line, case: "long-label", values: { id, max: String(MAX_LABEL_WORDS) } }));

/** The size findings of a flow folder: a label over the cap in the root or a phase, and a phase graph over the node cap, entry and ends included. */
function check(ctx) {
  const root = readGraph(ctx.text, ROOT_KINDS);
  if (!root) return [];
  const hits = longLabels(root);
  for (const { file, graph } of phaseGraphs(root, ctx)) {
    if (graph.nodes.size > MAX_PHASE_NODES) hits.push({ file, line: graph.start + 1, case: "crowded-phase", values: { max: String(MAX_PHASE_NODES) } });
    hits.push(...longLabels(graph).map((hit) => ({ file, ...hit })));
  }
  return hits;
}

module.exports = check;
