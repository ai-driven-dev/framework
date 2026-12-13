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
  const written = bullets(ctx.text);
  const PARAMETER = "{task-folder}";
  // The task folder is the one parameter of a standard rule: any non-empty value fills it.
  const holds = (rule) => {
    const [head, tail] = rule.split(PARAMETER);
    return tail === undefined ? written.includes(rule) : written.some((text) => text.length > head.length + tail.length && text.startsWith(head) && text.endsWith(tail));
  };
  // A rule naming /aidd-vcs: binds only a flow whose phases open a pull request.
  const publishes = ctx.files.some((file) => file.startsWith("actions/") && ctx.view(file).text.includes("/aidd-vcs:02-pull-request"));
  const line = ctx.lines.indexOf("## Transversal rules") + 1 || 1;
  return bullets(template)
    .filter((rule) => !rule.includes("{{") && (publishes || !rule.includes("/aidd-vcs:")) && !holds(rule))
    .map((rule) => ({ line, values: { rule } }));
};
