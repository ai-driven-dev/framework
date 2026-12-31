"use strict";
// A kept wireframe has a region (1) and its legend "1. ...", or links the design that holds the screen.
const { section } = require("./plan-model.cjs");

const DESIGN_LINK = /\]\([^)\s]+\)/u;

module.exports = (ctx) => {
  const s = section(ctx, "Wireframe");
  if (!s) return [];
  const body = s.body.join("\n");
  return DESIGN_LINK.test(body) || (/\(1\)/u.test(body) && /^1\. /mu.test(body)) ? [] : [{ line: s.line }];
};
