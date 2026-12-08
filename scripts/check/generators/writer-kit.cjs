"use strict";
// Each skill script that requires `./lib/<file>` of scripts/writer-kit/ gets a copy of that file, and of the kit
// files it requires in turn: a skill ships alone, so it cannot reach a file outside its own folder.
// A kit file in a skill's lib/ that none of its scripts needs is removed. Written by `run.cjs --fix`, from the pre-commit hook.
const fs = require("node:fs");
const path = require("node:path");

const KIT = path.join("scripts", "writer-kit");
const KIT_REQUIRE = /require\("\.\/([a-z0-9-]+\.cjs)"\)/gu;
const SCRIPT_REQUIRE = /require\("\.\/lib\/([a-z0-9-]+\.cjs)"\)/gu;

const rel = (file) => file.split(path.sep).join("/");
const namesIn = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);
const listOrEmpty = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []);

/** Every skill folder of every plugin. */
const skillsOf = (root) => listOrEmpty(path.join(root, "plugins")).flatMap((plugin) =>
  listOrEmpty(path.join(root, "plugins", plugin, "skills")).map((skill) => path.join(root, "plugins", plugin, "skills", skill)));

/** The kit files `names` need, themselves included, and a problem for each required file the kit lacks. */
function closure(kitDir, names) {
  const needed = new Set();
  const problems = [];
  const visit = (name) => {
    if (needed.has(name)) return;
    needed.add(name);
    for (const required of namesIn(fs.readFileSync(path.join(kitDir, name), "utf8"), KIT_REQUIRE)) {
      if (fs.existsSync(path.join(kitDir, required))) visit(required);
      else problems.push({ problem: `${rel(path.join(KIT, name))} requires ./${required}, which ${rel(KIT)} does not hold` });
    }
  };
  names.forEach(visit);
  return { needed, problems };
}

/** The file's bytes, or null when it does not exist: one read, so no check can go stale before it. */
function readIfPresent(file) {
  try {
    return fs.readFileSync(file);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

module.exports = {
  name: "writer-kit",
  watch: ["scripts/writer-kit/**", "plugins/*/skills/*/scripts/*.cjs", "plugins/*/skills/*/scripts/lib/*.cjs"],
  run({ root, write }) {
    const kitDir = path.join(root, KIT);
    const kitFiles = new Set(listOrEmpty(kitDir));
    const problems = [];
    const stale = [];
    for (const skill of skillsOf(root)) {
      const scripts = path.join(skill, "scripts");
      const required = listOrEmpty(scripts)
        .filter((file) => file.endsWith(".cjs"))
        .flatMap((file) => namesIn(fs.readFileSync(path.join(scripts, file), "utf8"), SCRIPT_REQUIRE))
        .filter((name) => kitFiles.has(name));
      const { needed, problems: missing } = closure(kitDir, required);
      problems.push(...missing);
      const lib = path.join(scripts, "lib");
      for (const name of [...kitFiles].sort()) {
        const copy = path.join(lib, name);
        const current = readIfPresent(copy);
        if (!needed.has(name)) {
          if (current === null) continue;
          stale.push(rel(path.relative(root, copy)));
          if (write) fs.rmSync(copy, { force: true });
          continue;
        }
        const source = fs.readFileSync(path.join(kitDir, name));
        if (current?.equals(source)) continue;
        stale.push(rel(path.relative(root, copy)));
        if (write) {
          fs.mkdirSync(lib, { recursive: true });
          fs.writeFileSync(copy, source);
        }
      }
    }
    return [...problems, ...stale];
  },
};
