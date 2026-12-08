"use strict";
// Each edge is a link in the action or a transversal rule; all exits but the default are labelled.
// A flow follows its edges through its scripts/flow-state.cjs, so it needs no link.
const FLOW_RUNTIME = "scripts/flow-state.cjs";
const { LINK } = require("../../../lib/ops.cjs");
const { flowOf, lineOf, edges, actionBoxes } = require("./mermaid.cjs");

module.exports = function routerEdges(ctx) {
  const flow = flowOf(ctx.text);
  if (flow === undefined) return [];
  const hits = [];
  const at = (needle) => lineOf(ctx.text, needle);
  const actions = actionBoxes(flow);
  const rules = ctx.text.split("## Transversal rules")[1] ?? "";
  const linked = !ctx.files.includes(FLOW_RUNTIME);
  const unlabeled = new Map();
  for (const [from, to, arrow, line] of edges(flow)) {
    for (const [start, end] of arrow.startsWith("<") ? [[from, to], [to, from]] : [[from, to]]) {
      if (arrow.includes("|")) continue;
      const seen = unlabeled.get(start);
      unlabeled.set(start, { line: seen?.line ?? line, targets: new Set([...(seen?.targets ?? []), end]) });
    }
    const source = actions.get(from);
    const target = actions.get(to);
    if (!linked || !source || !target || source === target) continue;
    const name = target.split("/").pop();
    if (new RegExp(`\\b${name.replace(/^\d\d-|\.md$/gu, "")}\\b`, "iu").test(rules)) continue;
    const text = ctx.files.includes(source) ? ctx.view(source).text : "";
    if (![...text.matchAll(LINK)].some((m) => m[1].split("/").pop() === name)) {
      hits.push({ line: at(line), offending: `${from} --> ${to}`, fix: `link ${name} from the step of ${source} that takes this edge` });
    }
  }
  for (const [from, { line, targets }] of unlabeled) {
    if (targets.size > 1) hits.push({ line: at(line), offending: `${from} --> ${[...targets].join(", ")}`, fix: "label the condition of each edge but the default one" });
  }
  return hits;
};
