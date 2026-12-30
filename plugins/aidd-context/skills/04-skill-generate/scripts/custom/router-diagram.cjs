"use strict";
// The router diagram is a flowchart LR whose boxes are exactly the action files.
const { flowOf, lineOf, splitArrows, nodeIds, actionBoxes, BOX } = require("./mermaid.cjs");

module.exports = function routerDiagram(ctx) {
  const flow = flowOf(ctx.text);
  const present = ctx.files.filter((f) => /^actions\/[^/]+\.md$/u.test(f));
  if (flow === undefined && !present.length) return [{ line: 1, case: "no-action" }];
  if (flow === undefined) return [{ line: 1, case: "no-diagram" }];
  const hits = [];
  const at = (needle) => lineOf(ctx.text, needle);
  if (!/^\s*flowchart LR\b/mu.test(flow)) hits.push({ line: at("```mermaid") + 1, offending: flow.split("\n")[0], case: "not-flowchart-lr" });
  const drawn = new Set(actionBoxes(flow).values());
  for (const action of present) if (!drawn.has(action)) hits.push({ line: at("```mermaid"), offending: action, case: "missing-node", values: { action } });
  for (const action of drawn) if (!present.includes(action)) hits.push({ line: at(action), offending: action, case: "node-without-action" });
  for (const [box, , label] of flow.matchAll(BOX)) {
    if (!/^actions\/[^"]+\.md$/u.test(label)) hits.push({ line: at(box), offending: box, case: "box-not-action" });
  }
  for (const raw of flow.split("\n")) {
    const line = raw.trim();
    for (const id of splitArrows(line).segments.flatMap(nodeIds)) {
      if (!/^[\w-]+$/u.test(id)) hits.push({ line: at(line), offending: id, case: "node-id-not-plain" });
    }
  }
  return hits;
};
