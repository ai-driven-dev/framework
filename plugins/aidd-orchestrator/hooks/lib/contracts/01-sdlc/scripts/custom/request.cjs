"use strict";
// The request's origin is one line, a ticket reference or `request`, and the request section holds text; the template op reads headings, not these.
const { headings } = require("../../../lib/markdown.cjs");

module.exports = (ctx) => {
  const found = [];
  const at = ctx.prose.findIndex((line) => line.startsWith("- Origin:"));
  if (at === -1) found.push({ line: 1, case: "missing-line" });
  else if (!/^\S/u.test(ctx.lines[at].slice("- Origin:".length).trim()) || ctx.lines[at].includes("{{")) found.push({ line: at + 1, case: "bad-line" });
  const marks = headings(ctx.prose);
  const request = marks.findIndex((h) => h.level === 2 && h.name === "Request");
  if (request !== -1) {
    const end = marks.slice(request + 1).find((h) => h.level <= 2)?.line ?? ctx.prose.length + 1;
    const body = ctx.prose.slice(marks[request].line, end - 1).join("").trim();
    if (body === "" || body.includes("{{")) found.push({ line: marks[request].line, case: "empty-request" });
  }
  return found;
};
