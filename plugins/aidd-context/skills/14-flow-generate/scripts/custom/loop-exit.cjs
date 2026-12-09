// @ts-check
"use strict";
// The flow runtime caps how often a run enters a phase, then names a stop outcome to take: a phase on a cycle needs one.
const { readRoot, reachable, stopOutcomes } = require("./flow-graph.cjs");

/** @param {{ text: string, lines: string[] }} ctx */
module.exports = (ctx) => {
  const root = readRoot(ctx.text);
  if (root.problem) return [];
  const targets = new Map([...root.routes].map(([from, drawn]) => [from, [...drawn.values()]]));
  /** Whether `phase` is reached again from its own routes. @param {string} phase */
  const onCycle = (phase) => reachable(targets.get(phase) ?? [], targets).has(phase);
  return [...root.phases]
    .filter((phase) => onCycle(phase) && stopOutcomes(root, phase).length === 0)
    .map((phase) => ({ line: ctx.lines.findIndex((line) => line.trim().startsWith(`${phase}["`)) + 1 || 1, fix: `give ${phase}, on a loop, an outcome that ends the run at a stop end` }));
};
