"use strict";
// A kept wireframe has a region (1) and its legend "1. ...", or links the task's ui.md, which holds the screen.
const { section } = require("./plan-model.cjs");

const UI_LINK = /\]\((?:[^)\s]*\/)?ui\.md\)/u;

module.exports = (ctx) => {
  const s = section(ctx, "Wireframe");
  if (!s) return [];
  const body = s.body.join("\n");
  return UI_LINK.test(body) || (/\(1\)/u.test(body) && /^1\. /mu.test(body)) ? [] : [{ line: s.line }];
};
