"use strict";
// The skill's capabilities.md File column names exactly the templates of assets/templates/memory.
const fs = require("node:fs");
const path = require("node:path");

const TEMPLATES = "assets/templates/memory";
const cells = (line) => line.replace(/^\||\|$/gu, "").split("|").map((cell) => cell.trim());

module.exports = (ctx) => {
  const rows = ctx.lines.map((line, index) => ({ line: index + 1, text: line })).filter(({ text }) => text.startsWith("|"));
  const header = rows.length ? cells(rows[0].text) : [];
  const column = header.indexOf("File");
  if (column < 0) return [{ line: rows[0]?.line ?? 1, case: "no-file-column" }];
  const named = rows.slice(1).filter(({ text }) => !/^\|[\s|:-]+\|$/u.test(text)).flatMap(({ line, text }) => (cells(text)[column]?.match(/[\w-]+\.md/gu) ?? []).map((file) => ({ file, line })));
  const dir = path.join(ctx.root, TEMPLATES);
  const present = fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => name.endsWith(".md")) : [];
  return [
    ...named.filter(({ file }) => !present.includes(file)).map(({ file, line }) => ({ line, offending: file, case: "missing-template", values: { file, templates: TEMPLATES } })),
    ...present.filter((file) => !named.some((row) => row.file === file)).map((file) => ({ line: 1, offending: file, case: "unnamed-template", values: { file } })),
  ];
};
