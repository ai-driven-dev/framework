"use strict";
// The request's origin is one line, a ticket reference or `request`, and the request section holds text; the template op reads headings, not these.
const { headings } = require("../../../lib/markdown.cjs");

/** The text under the level-2 heading `name`, or undefined when the heading is absent. */
function sectionText(prose, name) {
  const marks = headings(prose);
  const at = marks.findIndex((h) => h.level === 2 && h.name === name);
  if (at === -1) return undefined;
  const end = marks.slice(at + 1).find((h) => h.level <= 2)?.line ?? prose.length + 1;
  return { line: marks[at].line, body: prose.slice(marks[at].line, end - 1).join("").trim() };
}

module.exports = (ctx) => {
  const found = [];
  const at = ctx.prose.findIndex((line) => line.startsWith("- Origin:"));
  if (at === -1) found.push({ line: 1, case: "missing-line" });
  else if (!/^\S/u.test(ctx.lines[at].slice("- Origin:".length).trim()) || ctx.lines[at].includes("{{")) found.push({ line: at + 1, case: "bad-line" });
  const request = sectionText(ctx.prose, "Request");
  if (request && (request.body === "" || request.body.includes("{{"))) found.push({ line: request.line, case: "empty-request" });
  return found;
};
