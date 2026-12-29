"use strict";
// Phase table: one row minimum, dependencies on earlier phases, one file per row, no unlisted file.
const fs = require("node:fs");
const path = require("node:path");
const { phaseRows } = require("./plan-model.cjs");

module.exports = (ctx) => {
  const { listed, rows, line } = phaseRows(ctx);
  const found = [];
  if (!listed) found.push({ line, case: "no-row" });
  for (const c of rows) {
    const cell = c.at(-1).replace(/`/gu, "");
    const ok = cell === "none" || cell.split(/\s*,\s*/u).every((p) => /^\d+$/u.test(p) && Number(p) < Number(c[0]));
    if (!ok) found.push({ line, offending: cell, case: "bad-dependency", values: { phase: c[0] } });
  }
  for (let n = 1; n <= listed; n += 1) {
    if (!fs.existsSync(path.join(ctx.root, `phase-${n}.md`))) found.push({ file: `phase-${n}.md`, line: 1, case: "file-missing" });
  }
  for (const name of ctx.files) {
    const m = /^phase-(\d+)\.md$/u.exec(name);
    if (m && Number(m[1]) > listed) found.push({ file: name, line: 1, case: "file-unlisted" });
  }
  return found;
};
