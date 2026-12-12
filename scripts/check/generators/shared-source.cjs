"use strict";
// One flow owns the source.md kind: its template, contract and validator. Each other flow whose phases link that
// template gets a copy of the kit, since a skill ships alone and cannot reach another's folder. Written by `run.cjs --fix`.
const fs = require("node:fs");
const path = require("node:path");

const OWNER = path.join("plugins", "aidd-orchestrator", "skills", "01-sdlc");
const FILES = ["assets/source-template.md", "scripts/contract.json", "scripts/validate-source.cjs", "scripts/custom/request.cjs"];
const LINK = "](../assets/source-template.md)";

const rel = (file) => file.split(path.sep).join("/");
const listOrEmpty = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []);

/** Whether a skill's router or one of its actions links the kit's template. @param {string} skill */
const linksTemplate = (skill) =>
  [path.join(skill, "SKILL.md"), ...listOrEmpty(path.join(skill, "actions")).filter((name) => name.endsWith(".md")).map((name) => path.join(skill, "actions", name))].some((file) => fs.existsSync(file) && fs.readFileSync(file, "utf8").includes(LINK));

/** Every skill folder but the owner that links the template. @param {string} root */
const takersOf = (root) =>
  listOrEmpty(path.join(root, "plugins"))
    .flatMap((plugin) => listOrEmpty(path.join(root, "plugins", plugin, "skills")).map((skill) => path.join(root, "plugins", plugin, "skills", skill)))
    .filter((skill) => skill !== path.join(root, OWNER) && linksTemplate(skill));

module.exports = {
  name: "shared-source",
  FILES,
  watch: [`${rel(OWNER)}/**`, "plugins/*/skills/*/SKILL.md", "plugins/*/skills/*/actions/*.md", ...FILES.map((file) => `plugins/*/skills/*/${file}`)],
  run({ root, write }) {
    if (!fs.existsSync(path.join(root, OWNER))) return [];
    const stale = [];
    for (const skill of takersOf(root)) {
      for (const file of FILES) {
        const source = fs.readFileSync(path.join(root, OWNER, file));
        const copy = path.join(skill, file);
        if (fs.existsSync(copy) && fs.readFileSync(copy).equals(source)) continue;
        stale.push(rel(path.relative(root, copy)));
        if (write) {
          fs.mkdirSync(path.dirname(copy), { recursive: true });
          fs.writeFileSync(copy, source);
        }
      }
    }
    return stale;
  },
};
