"use strict";
// Each round opens with the lines every reader looks for first; the template op reads headings, not these bullets.
const { headings } = require("../../../lib/markdown.cjs");

// A line is found in the prose view, where fences and comments are blank, and its value read from the raw line, where inline code is whole.
const LINES = [
  ["Diff", /^`\S+\.\.\.[0-9a-f]{7,40}`/u, "`<base>...<short sha of HEAD>`"],
  ["Uncommitted changes", /^(?:yes|no)$/u, "yes or no"],
  ["Axes", /^\S/u, "the axes that ran"],
  ["Verdict", /^(?:approve|changes-requested|blocked), because \S/u, "approve|changes-requested|blocked, because <what sets it>"],
];

module.exports = (ctx) => {
  const found = [];
  const marks = headings(ctx.prose);
  marks.forEach((round, index) => {
    if (round.level !== 2 || !/^Round\b/u.test(round.name)) return;
    const end = marks.slice(index + 1).find((h) => h.level <= 3)?.line ?? ctx.prose.length + 1;
    const head = ctx.prose.slice(round.line, end - 1);
    const label = round.name.replace(/^Round\s*/u, "");
    for (const [name, accepted, expect] of LINES) {
      const at = head.findIndex((l) => l.startsWith(`- ${name}:`));
      if (at === -1) found.push({ line: round.line, case: "missing-line", values: { round: label, name } });
      else if (!accepted.test(ctx.lines[round.line + at].slice(name.length + 3).trim())) found.push({ line: round.line + 1 + at, case: "bad-line", values: { round: label, name, expect } });
    }
  });
  return found;
};
