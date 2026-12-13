// @ts-check
"use strict";
// The loop cap refuses a route back into a phase, so every phase offers an outcome that stops the run.
const { readRoot, stoplessPhases } = require("./flow-graph.cjs");

/** @param {{ text: string, lines: string[] }} ctx */
module.exports = (ctx) => {
  const root = readRoot(ctx.text);
  if (root.problem) return [];
  return stoplessPhases(root).map((phase) => ({ line: ctx.lines.findIndex((line) => line.trim().startsWith(`${phase}["`)) + 1 || 1, values: { phase } }));
};
