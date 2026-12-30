"use strict";
// A skill that fills a template into a document ships the contract that checks the document's required form.
// Read from disk, not the index: a contract written but not yet added still counts.
const fs = require("node:fs");
const path = require("node:path");

const TEMPLATE = /-template\.md$/u;
const list = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []);

module.exports = (ctx) => {
  const root = path.resolve(path.dirname(ctx.abs), "..");
  const found = [];
  for (const plugin of list(path.join(root, "plugins"))) {
    for (const name of list(path.join(root, "plugins", plugin, "skills"))) {
      const skill = path.join(root, "plugins", plugin, "skills", name);
      if (fs.existsSync(path.join(skill, "scripts", "contract.json"))) continue;
      for (const template of list(path.join(skill, "assets")).filter((f) => TEMPLATE.test(f))) {
        found.push({ file: path.relative(ctx.root, path.join(skill, "assets", template)), line: 1, values: { skill: `${plugin}:${name}` } });
      }
    }
  }
  return found;
};
