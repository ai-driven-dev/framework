"use strict";
// The standard lines are the slot-free prose lines of the flow template, its opening line and its transversal rule, so the template stays their only source.
const fs = require("node:fs");
const path = require("node:path");

const PARAMETER = "{task-folder}";
const FRONT_MATTER = "---";
const FENCE = "```";
const HEADING = /^(#{1,6}) /u;
const SLOT = "{{";

/** The lines of `text` outside its front matter and fences. */
function prose(text) {
  const lines = text.split(/\r?\n/u);
  const body = lines[0] === FRONT_MATTER ? lines.slice(lines.indexOf(FRONT_MATTER, 1) + 1) : lines;
  let fenced = false;
  return body.filter((line) => {
    if (line.startsWith(FENCE)) fenced = !fenced;
    return !fenced && !line.startsWith(FENCE);
  });
}

module.exports = (ctx) => {
  const template = prose(fs.readFileSync(path.resolve(ctx.contractDir, "../assets/flow-template.md"), "utf8"));
  const written = prose(ctx.text);
  // The task folder is the one parameter of a standard line: any non-empty value fills it.
  const holds = (standard) => {
    const [head, tail] = standard.split(PARAMETER);
    return written.some((text) => (tail === undefined ? text === standard : text.length > head.length + tail.length && text.startsWith(head) && text.endsWith(tail)));
  };
  // A missing line is reported on the heading the template puts above it; a heading holding a slot is found by its level.
  const lineOf = (heading) => {
    const level = HEADING.exec(heading)[1];
    const at = heading.includes(SLOT) ? ctx.lines.findIndex((text) => HEADING.exec(text)?.[1] === level) : ctx.lines.indexOf(heading);
    return at + 1 || 1;
  };
  let heading = "# ";
  const missing = [];
  for (const line of template) {
    if (HEADING.test(line)) heading = line;
    else if (line.trim() !== "" && !line.includes(SLOT) && !holds(line)) missing.push({ line: lineOf(heading), values: { rule: line } });
  }
  return missing;
};
