"use strict";
// A declared skills[] equals the skill folders, agents[] names existing files, descriptions match.
const fs = require("node:fs");
const path = require("node:path");

module.exports = (ctx) => {
  let manifest;
  try {
    manifest = JSON.parse(ctx.text);
  } catch {
    return [];
  }
  const plugin = path.resolve(path.dirname(ctx.abs), "..");
  const dir = path.join(plugin, "skills");
  const onDisk = fs.existsSync(dir) ? fs.readdirSync(dir).filter((s) => fs.existsSync(path.join(dir, s, "SKILL.md"))).map((s) => `./skills/${s}`) : [];
  const listed = manifest.skills ?? onDisk;
  const lineOf = (key) => ctx.lines.findIndex((l) => l.includes(`"${key}"`)) + 1 || 1;
  const found = [];
  for (const s of onDisk) if (!listed.includes(s)) found.push({ line: lineOf("skills"), offending: s, case: "skill-unlisted", values: { name: s } });
  for (const s of listed) if (!onDisk.includes(s)) found.push({ line: lineOf("skills"), offending: s, case: "skill-missing", values: { name: s } });
  for (const a of manifest.agents ?? []) if (!fs.existsSync(path.join(plugin, a))) found.push({ line: lineOf("agents"), offending: a, case: "agent-missing", values: { name: a } });
  const market = path.resolve(plugin, "../../.claude-plugin/marketplace.json");
  if (fs.existsSync(market)) {
    const entry = JSON.parse(fs.readFileSync(market, "utf8")).plugins?.find((p) => p.name === manifest.name);
    if (!entry) found.push({ line: lineOf("name"), offending: manifest.name, case: "not-in-marketplace" });
    else if (entry.description !== manifest.description) found.push({ line: lineOf("description"), offending: manifest.description, case: "description-differs" });
  }
  return found;
};
