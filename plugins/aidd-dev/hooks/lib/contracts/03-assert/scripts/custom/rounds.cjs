"use strict";
// Each round opens with the lines every reader looks for first; the template op reads headings, not these bullets.
const { headings } = require("../../../lib/markdown.cjs");

// A line is found in the prose view, where fences and comments are blank, and its value read from the raw line, where inline code is whole.
const LINES = [
  ["Head", /^`[0-9a-f]{7,40}`$/u, "`<short sha of HEAD>`"],
  ["Uncommitted changes", /^(?:yes|no)$/u, "yes or no"],
  ["Verdict", /^(?:PASS|FAIL)$/u, "PASS or FAIL"],
];

const cells = (line) => line.split(/(?<!\\)\|/u).slice(1, -1).map((cell) => cell.trim());

/** The rows of the Check table between two lines whose Exit holds no exit code. A planted fault exits non-zero on purpose, so any code counts. */
function unproven(lines, from, to) {
  const start = lines.findIndex((l, i) => i >= from && i < to && /^\|\s*Check\s*\|\s*Exit\s*\|/u.test(l));
  const rows = [];
  if (start === -1) return rows;
  for (let i = start + 2; i < to && lines[i].startsWith("|"); i++) {
    const [check, exit = ""] = cells(lines[i]);
    if (!/^`?\d/u.test(exit)) rows.push({ line: i + 1, check });
  }
  return rows;
}

module.exports = (ctx) => {
  const found = [];
  const marks = headings(ctx.prose);
  const last = marks.findLast((h) => h.level === 2 && /^Round\b/u.test(h.name));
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
    // An earlier round is never rewritten, so only the last one answers for its verdict.
    if (round !== last || !head.some((l) => /^- Verdict: PASS\s*$/u.test(l))) return;
    for (const { line, check } of unproven(ctx.lines, round.line, end - 1)) found.push({ line, case: "unproven-pass", values: { round: label, check } });
  });
  return found;
};
