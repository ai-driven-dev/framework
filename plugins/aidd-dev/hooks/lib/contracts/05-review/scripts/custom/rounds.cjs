"use strict";
// Each round opens with the lines every reader looks for first; the template op reads headings, not these bullets.
const { headings } = require("../../../lib/markdown.cjs");

const REQUIRED = ["Diff", "Uncommitted changes", "Axes", "Verdict"];
const VERDICT = /^- Verdict:\s*(?:approve|changes-requested|blocked), because \S/u;

module.exports = (ctx) => {
  const found = [];
  const marks = headings(ctx.prose);
  marks.forEach((round, index) => {
    if (round.level !== 2 || !/^Round\b/u.test(round.name)) return;
    const end = marks.slice(index + 1).find((h) => h.level <= 3)?.line ?? ctx.prose.length + 1;
    const head = ctx.prose.slice(round.line, end - 1);
    for (const name of REQUIRED) {
      const line = head.find((l) => l.startsWith(`- ${name}:`));
      if (line === undefined) found.push({ line: round.line, case: "missing-line", values: { round: round.name.replace(/^Round\s*/u, ""), name } });
      else if (name === "Verdict" && !VERDICT.test(line)) found.push({ line: round.line + 1 + head.indexOf(line), case: "bad-verdict", values: { round: round.name.replace(/^Round\s*/u, "") } });
    }
  });
  return found;
};
