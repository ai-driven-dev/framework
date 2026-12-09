// @ts-check
"use strict";
// The flow runtime lets a run stop at any end but `done` without proof, so the success route must end there.
const { readRoot, SUCCESS_END } = require("./flow-graph.cjs");

/** @param {{ text: string, lines: string[] }} ctx */
module.exports = (ctx) => {
  const root = readRoot(ctx.text);
  if (root.problem || root.ends.has(SUCCESS_END)) return [];
  return [{ line: ctx.lines.indexOf("```mermaid") + 1 || 1, fix: "end the success route at a root end with the id done" }];
};
