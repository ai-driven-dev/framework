"use strict";
// In phase order: the tree holds module folders only, each once; until its phase starts, one marked changed or removed exists on disk or was created earlier.
const fs = require("node:fs");
const path = require("node:path");
const { phaseRows, section } = require("./plan-model.cjs");

const MARK = /✅|✏|❌/u;
// A name is words joined by single spaces: a run of two or more spaces starts the responsibility.
const LINE = /^([\s│├└─|]*)(\S+(?: \S+)*)/u;

module.exports = (ctx) => {
  const found = [];
  let created = [];
  let deleted = [];
  const { listed } = phaseRows(ctx);
  for (let n = 1; n <= listed; n += 1) {
    const file = `phase-${n}.md`;
    if (!fs.existsSync(path.join(ctx.root, file))) continue;
    const phase = ctx.view(file);
    const pending = phase.fm.fields.status === "pending";
    const s = section(phase, "Architecture projection");
    const block = (s?.body.join("\n").match(/```[^\n]*\n([\s\S]*?)```/u) ?? [, ""])[1];
    let folders = [];
    const seen = [];
    const made = [];
    const gone = [];
    for (const raw of block.split("\n")) {
      const mark = (raw.match(MARK) ?? [""])[0];
      const m = raw.replace(/[✅✏❌️]/gu, " ").match(LINE);
      if (!m || m[2] === ".") continue;
      const name = m[2].split(" ")[0];
      if (!name.endsWith("/") || /^(?:__\w+__|tests?|specs?)\/$/u.test(name)) {
        found.push({ file, line: s.line, offending: raw.trim(), case: "not-module", values: { name } });
        continue;
      }
      const indent = m[1].length;
      const parents = folders.filter((f) => f.indent < indent);
      const rel = [...parents.map((f) => f.name), name.replace(/\/$/u, "")].join("/").replace(/\/+/gu, "/");
      folders = [...parents, { indent, name: name.replace(/\/$/u, "") }];
      if (seen.includes(rel)) found.push({ file, line: s.line, offending: rel, case: "duplicate", values: { path: rel } });
      seen.push(rel);
      const present = (fs.existsSync(path.join(ctx.project, rel)) || created.includes(rel)) && !deleted.includes(rel);
      if (pending && (mark === "✏" || mark === "❌") && !present) found.push({ file, line: s.line, offending: rel, case: "missing", values: { path: rel, action: mark === "✏" ? "changed" : "removed" } });
      if (mark === "✅") made.push(rel);
      if (mark === "❌") gone.push(rel);
    }
    if (!seen.length) found.push({ file, line: s?.line ?? 1, case: "empty", values: {} });
    created = [...created, ...made];
    deleted = [...deleted.filter((d) => !made.includes(d)), ...gone];
  }
  return found;
};
