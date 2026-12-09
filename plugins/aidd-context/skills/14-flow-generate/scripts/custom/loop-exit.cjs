// @ts-check
"use strict";
// The flow runtime caps how often a run enters a phase, then names a stop outcome to take: a phase on a cycle needs one.
const { readRoot, SUCCESS_END } = require("./flow-graph.cjs");

/** Whether `phase` is reached again from its own routes. @param {string} phase @param {Map<string, Map<string, string>>} routes */
function onCycle(phase, routes) {
  const seen = new Set([...(routes.get(phase)?.values() ?? [])]);
  for (const id of seen) for (const next of routes.get(id)?.values() ?? []) seen.add(next);
  return seen.has(phase);
}

/** @param {{ text: string, lines: string[] }} ctx */
module.exports = (ctx) => {
  const root = readRoot(ctx.text);
  if (root.problem) return [];
  const stops = (/** @type {string} */ phase) => [...(root.routes.get(phase)?.values() ?? [])].some((target) => !root.phases.has(target) && target !== SUCCESS_END);
  return [...root.phases]
    .filter((phase) => onCycle(phase, root.routes) && !stops(phase))
    .map((phase) => ({ line: ctx.lines.findIndex((line) => line.trim().startsWith(`${phase}["`)) + 1 || 1, fix: `give ${phase}, on a loop, an outcome that ends the run at a stop end` }));
};
