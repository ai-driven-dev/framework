// @ts-check
"use strict";
// The flow runtime proves a call by what its node opens with, so a node opening with free text could never be proved.
const { callNodes, callOf } = require("./flow-graph.cjs");

/** @param {{ text: string }} ctx */
module.exports = (ctx) =>
  callNodes(ctx.text)
    .filter((node) => !callOf(node.text))
    .map((node) => ({ line: node.line, offending: node.text, fix: "open the call node with /<plugin>:<skill>, /<skill> or <name> agent" }));
