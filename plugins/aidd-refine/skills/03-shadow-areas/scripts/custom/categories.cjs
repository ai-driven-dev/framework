"use strict";
// Each section is a category with gaps, once, in report order, and Closed comes last.
const { CATEGORIES, CLOSED, report } = require("./report-model.cjs");

module.exports = (ctx) => {
  const { sections, gaps } = report(ctx);
  let previous = -1;
  return sections.flatMap((section) => {
    const offending = `## ${section.name}`;
    const rank = section.name === CLOSED ? CATEGORIES.length : CATEGORIES.indexOf(section.name);
    if (rank < 0) return [{ line: section.line, offending, case: "unknown-category", values: { categories: CATEGORIES.join(", ") } }];
    if (rank <= previous) return [{ line: section.line, offending, case: "category-order", values: { categories: CATEGORIES.join(", ") } }];
    previous = rank;
    if (!gaps.some((gap) => gap.category === section.name)) return [{ line: section.line, offending, case: "empty-section" }];
    return [];
  });
};
