"use strict";
// The options of an idea weigh it, another way and doing nothing, each with its cost and, after `→`, what it gives.
const { report } = require("./report-model.cjs");

const KEEP = /^- Keep it: /u;
const NOTHING = /^- Do nothing: /u;

module.exports = (ctx) =>
  report(ctx).sections.filter((s) => s.name === "Options").flatMap(({ line, items }) => {
    const at = { line, offending: "### Options" };
    const missing = [
      ...(items.some((item) => KEEP.test(item.text)) ? [] : ["keep"]),
      ...(items.some((item) => NOTHING.test(item.text)) ? [] : ["nothing"]),
      ...(items.some((item) => !KEEP.test(item.text) && !NOTHING.test(item.text)) ? [] : ["alternative"]),
    ];
    return [
      ...missing.map((name) => ({ ...at, case: name })),
      ...items.filter((item) => !item.text.includes("→")).map((item) => ({ line: item.line, offending: item.text, case: "gives" })),
    ];
  });
