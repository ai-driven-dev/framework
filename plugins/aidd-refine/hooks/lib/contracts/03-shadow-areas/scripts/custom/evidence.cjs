"use strict";
// Each gap quotes its source: origin if open, both sides if contradicted, answer if closed.
const fs = require("node:fs");
const path = require("node:path");
const { report, flat } = require("./report-model.cjs");

module.exports = (ctx) => {
  const name = ctx.fm.fields.source;
  if (!name) return [];
  const line = ctx.fm.fieldLine.source;
  if (/[\\/]/u.test(name)) return [{ line, offending: `source: ${name}`, case: "source-has-path" }];
  let source;
  try {
    source = flat(fs.readFileSync(path.join(ctx.root, name), "utf8"));
  } catch {
    return [{ line, offending: `source: ${name}`, case: "source-missing", values: { name } }];
  }
  return report(ctx).gaps.flatMap((gap) => {
    const needed = gap.category === "contradiction" ? 2 : 1;
    const reason = gap.closed ? "closed-without-answer" : needed === 2 ? "contradiction-without-both" : "open-without-origin";
    const found = gap.quotes.length < needed ? [{ line: gap.line, offending: gap.text, case: reason }] : [];
    for (const quote of gap.quotes) if (!source.includes(flat(quote.text))) found.push({ line: quote.line, offending: quote.text, case: "quote-not-in-source", values: { name } });
    return found;
  });
};
