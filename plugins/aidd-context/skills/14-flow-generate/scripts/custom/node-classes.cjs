// @ts-check
"use strict";
// A reader tells a node's kind by its color, so every node of the root and of each phase carries the palette class of its kind.
const { PALETTE, BOX_CLASS, PHASE, PHASE_KINDS, readGraph, classOf } = require("./flow-graph.cjs");

/**
 * @typedef {import("./flow-graph.cjs").Graph} Graph
 * @typedef {{ file?: string, line: number, case: string, values: Record<string, string> }} Finding
 * @typedef {{ text: string, files: string[], view: (file: string) => { text: string } }} Context
 */

const ignore = () => {};
/** @type {Readonly<Record<string, string>>} */
const STYLES = PALETTE;

/** @param {Graph} graph @param {boolean} root @param {string} [file] @returns {Finding[]} */
function findings(graph, root, file) {
  /** @type {Finding[]} */
  const found = [];
  /** @param {number} line @param {string} problem @param {Record<string, string>} values */
  const hit = (line, problem, values) => found.push({ file, line, case: problem, values });
  for (const [name, { style, line }] of graph.classDefs) {
    if (!Object.hasOwn(STYLES, name)) hit(line, "unknown-class", { name });
    else if (style !== STYLES[name]) hit(line, "off-palette", { name, style: STYLES[name] });
  }
  const nodes = [...graph.nodes].map(([id, { kind, line }]) => ({ id, line, expected: classOf(id, kind, root) }));
  const boxes = [...graph.boxes].map(([id, { line }]) => ({ id, line, expected: BOX_CLASS }));
  for (const { id, line, expected } of [...nodes, ...boxes]) {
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
  const root = readGraph(ctx.text, { phase: PHASE }, ignore);
  if (!root) return [];
  const phases = [...root.nodes.values()].flatMap(({ value }) => (value && ctx.files.includes(value) ? [value] : []));
  return [
    ...findings(root, true),
    ...[...new Set(phases)].flatMap((file) => {
      const phase = readGraph(ctx.view(file).text, PHASE_KINDS, ignore);
      return phase ? findings(phase, false, file) : [];
    }),
  ];
};
