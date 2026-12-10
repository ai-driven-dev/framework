// @ts-check
"use strict";
// A reader tells a node's kind by its color, so every node of the root and of each phase carries the palette class of its kind.
const { PALETTE, PHASE, readGraph, readRoot, phaseGraphs, classOf, stopsOf } = require("./flow-graph.cjs");

/**
 * @typedef {import("./flow-graph.cjs").Graph} Graph
 * @typedef {{ file?: string, line: number, case: string, values: Record<string, string> }} Finding
 * @typedef {{ text: string, files: string[], view: (file: string) => { text: string } }} Context
 */

/** @param {Graph} graph @param {Set<string>} stops the ends of `graph` that stop the run @param {string} [file] @returns {Finding[]} */
function findings(graph, stops, file) {
  /** @type {Finding[]} */
  const found = [];
  /** @param {number} line @param {string} problem @param {Record<string, string>} values */
  const hit = (line, problem, values) => found.push({ file, line, case: problem, values });
  for (const [name, { style, line }] of graph.classDefs) {
    if (!Object.hasOwn(PALETTE, name)) hit(line, "unknown-class", { name });
    else if (style !== PALETTE[name]) hit(line, "off-palette", { name, style: PALETTE[name] });
  }
  for (const [id, { kind, value, line }] of graph.nodes) {
    const expected = classOf(id, kind, stops, value);
    const given = graph.classes.get(id) ?? [];
    if (given.length !== 1 || given[0] !== expected) hit(line, "unclassed-node", { id, class: expected });
  }
  for (const name of new Set([...graph.classes.values()].flat())) {
    if (!graph.classDefs.has(name)) hit(graph.start + 1, "undefined-class", { name });
  }
  return found;
}

/** @param {Context} ctx @returns {Finding[]} */
module.exports = (ctx) => {
  const graph = readGraph(ctx.text, { phase: PHASE });
  if (!graph) return [];
  const root = readRoot(ctx.text);
  return [...findings(graph, stopsOf(root)), ...phaseGraphs(graph, ctx).flatMap(({ id, file, graph: drawn }) => findings(drawn, stopsOf(root, id), file))];
};
