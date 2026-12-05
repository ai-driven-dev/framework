"use strict";
// The standard rules are the slot-free transversal rules of the flow template, so the template stays their only source.
const fs = require("node:fs");
const path = require("node:path");

const bullets = (text) => {
  const lines = text.split("\n");
  const start = lines.indexOf("## Transversal rules");
  if (start < 0) return [];
  const end = lines.findIndex((line, index) => index > start && line.startsWith("#"));
  return lines.slice(start + 1, end < 0 ? undefined : end).filter((line) => line.startsWith("- ")).map((line) => line.slice(2));
};

module.exports = (ctx) => {
  const template = fs.readFileSync(path.resolve(ctx.contractDir, "../assets/flow-template.md"), "utf8");
  const present = new Set(bullets(ctx.text));
  const line = ctx.lines.indexOf("## Transversal rules") + 1 || 1;
  return bullets(template)
    .filter((rule) => !rule.includes("{{") && !present.has(rule))
    .map((rule) => ({ line, fix: `keep the standard rule: ${rule}` }));
};
