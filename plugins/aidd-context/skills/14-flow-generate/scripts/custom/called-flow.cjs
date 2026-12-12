// @ts-check
"use strict";
// A call never runs another flow: a skill shipping the flow runtime is one, whichever plugin ships it. A skill not found
// is not checked.
const fs = require("node:fs");
const path = require("node:path");
const { readGraph, phaseGraphs, PHASE, CAPABILITY } = require("./flow-graph.cjs");
const { skillFolders } = require("./report-scope.cjs");

const RUNTIME = path.join("scripts", "flow-state.cjs");

module.exports = (ctx) => {
  const root = readGraph(ctx.text, { phase: PHASE });
  if (!root) return [];
  return phaseGraphs(root, ctx).flatMap(({ file, graph }) =>
    [...graph.nodes.values()]
      .filter((node) => node.kind === "call")
      .flatMap((node) => [...(node.value ?? "").matchAll(CAPABILITY)].map(([, , ref]) => ({ node, ref })))
      .filter(({ ref }) => skillFolders(ctx.contractDir, ctx.root, ...ref.split(":")).some((folder) => fs.existsSync(path.join(folder, RUNTIME))))
      .map(({ node, ref }) => ({ file, line: node.line, values: { ref } })),
  );
};
