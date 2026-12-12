"use strict";
// Each round holds the lines a resumer reads first and a hypothesis table of allowed values; the template op reads headings, not these.
const { headings } = require("../../../lib/markdown.cjs");

const FILLED = (value) => /\S/u.test(value) && !value.includes("{{");
const LINES = {
  "Symptom and reproduction": [
    ["Source", FILLED, "filled"],
    ["Expected", FILLED, "filled"],
    ["Observed", FILLED, "filled"],
    ["Reproduction", FILLED, "filled"],
  ],
  Conclusion: [
    ["Status", (value) => /^(?:confirmed|blocked)$/u.test(value), "confirmed or blocked"],
    ["Cause or blocker", FILLED, "filled"],
    ["Handoff", FILLED, "filled"],
  ],
};
const COLUMNS = [
  [1, "Confidence", (cell) => /^(?:[1-9]|10)$/u.test(cell), "a whole number from 1 to 10"],
  [2, "Discriminating check", FILLED, "filled"],
  [3, "Evidence", FILLED, "filled"],
  [4, "Status", (cell) => /^(?:confirmed|refuted|untested)$/u.test(cell), "confirmed, refuted or untested"],
];

const cells = (line) => line.trim().replace(/^\||\|$/gu, "").split("|").map((cell) => cell.trim());

module.exports = (ctx) => {
  const found = [];
  const marks = headings(ctx.prose);
  marks.forEach((round, index) => {
    if (round.level !== 2 || !/^Round\b/u.test(round.name)) return;
    const label = round.name.replace(/^Round\s*/u, "");
    const after = marks.slice(index + 1);
    const roundEnd = after.find((h) => h.level <= 2)?.line ?? ctx.prose.length + 1;
    const body = (name) => {
      const at = after.findIndex((h) => h.level === 3 && h.name === name && h.line < roundEnd);
      if (at === -1) return undefined;
      const start = after[at].line;
      const end = after.slice(at + 1).find((h) => h.level <= 3)?.line ?? ctx.prose.length + 1;
      return { start, lines: ctx.prose.slice(start, Math.min(end, roundEnd) - 1) };
    };
    for (const [section, lines] of Object.entries(LINES)) {
      const part = body(section);
      if (!part) continue;
      for (const [name, accepted, expect] of lines) {
        const at = part.lines.findIndex((l) => l.startsWith(`- ${name}:`));
        if (at === -1) found.push({ line: round.line, case: "missing-line", values: { round: label, name } });
        else if (!accepted(ctx.lines[part.start + at].slice(name.length + 3).trim())) found.push({ line: part.start + 1 + at, case: "bad-line", values: { round: label, name, expect } });
      }
    }
    const table = body("Hypotheses and observations");
    let confirmed = false;
    if (table) {
      // the header and its separator come first; every later table line is one hypothesis
      table.lines.map((text, at) => ({ text, line: table.start + 1 + at })).filter(({ text }) => text.trim().startsWith("|")).slice(2).forEach(({ text, line }) => {
        const row = cells(text);
        for (const [column, name, accepted, expect] of COLUMNS) {
          if (!accepted(row[column] ?? "")) found.push({ line, case: "bad-row", values: { round: label, hypothesis: row[0], column: name, expect } });
        }
        if (row[4] === "confirmed") confirmed = true;
      });
    }
    const conclusion = body("Conclusion");
    const status = conclusion?.lines.find((l) => l.startsWith("- Status:"))?.slice("- Status:".length).trim();
    if (status === "confirmed" && !confirmed) found.push({ line: conclusion.start, case: "unconfirmed", values: { round: label } });
  });
  return found;
};
