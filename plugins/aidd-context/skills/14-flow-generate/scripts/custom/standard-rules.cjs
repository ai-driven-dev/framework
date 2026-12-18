"use strict";
// The standard rules are the slot-free transversal rules of the flow template, so the template stays their only source.
const fs = require("node:fs");
const path = require("node:path");

const PARAMETER = "{task-folder}";
const HEADING = "## Transversal rules";
const BULLET = "- ";

const bullets = (text) => {
  const lines = text.split(/\r?\n/u);
  const start = lines.indexOf(HEADING);
  if (start < 0) return [];
  const end = lines.findIndex((line, index) => index > start && line.startsWith("#"));
  return lines.slice(start + 1, end < 0 ? undefined : end).filter((line) => line.startsWith(BULLET)).map((line) => line.slice(BULLET.length));
};

module.exports = (ctx) => {
  const template = fs.readFileSync(path.resolve(ctx.contractDir, "../assets/flow-template.md"), "utf8");
  const written = bullets(ctx.text);
  // The task folder is the one parameter of a standard rule: any non-empty value fills it.
  const placed = (rule) => {
    const [head, tail] = rule.split(PARAMETER);
    return written.findIndex((text) => (tail === undefined ? text === rule : text.length > head.length + tail.length && text.startsWith(head) && text.endsWith(tail)));
  };
  const line = ctx.lines.indexOf(HEADING) + 1 || 1;
  // A rule is missing when written nowhere, and misplaced when written before the standard rule the template puts ahead of it.
  let last = -1;
  return bullets(template)
    .filter((rule) => !rule.includes("{{"))
    .filter((rule) => {
      const at = placed(rule);
      const kept = at > last;
      last = Math.max(last, at);
      return !kept;
    })
    .map((rule) => ({ line, values: { rule } }));
};
