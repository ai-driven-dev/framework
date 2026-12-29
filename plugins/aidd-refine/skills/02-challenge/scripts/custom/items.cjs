"use strict";
// Only the aim stands outside a section; every section line is a `- ` item, `- None` alone.
const { report, NONE } = require("./report-model.cjs");

module.exports = (ctx) => {
  const { sections, stray } = report(ctx);
  return [
    ...stray.map((at) => ({ line: at.line, offending: at.text, case: "stray-outside-section" })),
    ...sections.flatMap((s) => [
      ...s.stray.map((at) => ({ line: at.line, offending: at.text, case: "stray-in-section", values: { section: s.name } })),
      ...(s.items.length > 1 && s.items.some((item) => item.text.trim() === NONE) ? [{ line: s.line, offending: `### ${s.name}`, case: "none-not-alone", values: { none: NONE, section: s.name } }] : []),
    ]),
  ];
};
