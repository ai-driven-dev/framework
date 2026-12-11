const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { it } = require("node:test");

const ROOT = path.resolve(__dirname, "../../..");

/** Each contract folder: its rules and custom/ scripts; data files beside them are no scripts. */
function contracts() {
  const out = [{ file: path.join(ROOT, "scripts/check/contracts"), rules: fs.readdirSync(path.join(ROOT, "scripts/check/contracts")).filter((f) => f.endsWith(".json")).flatMap((f) => Object.values(JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/check/contracts", f), "utf8")).rules)) }];
  for (const plugin of fs.readdirSync(path.join(ROOT, "plugins"))) {
    const skills = path.join(ROOT, "plugins", plugin, "skills");
    if (!fs.existsSync(skills)) continue;
    for (const skill of fs.readdirSync(skills)) {
      const scripts = path.join(skills, skill, "scripts");
      const file = path.join(scripts, "contract.json");
      if (!fs.existsSync(file)) continue;
      const rulesOf = (name) => (fs.existsSync(path.join(scripts, name)) ? Object.values(JSON.parse(fs.readFileSync(path.join(scripts, name), "utf8")).rules) : []);
      // a flow contract shares custom/ with the skill's report contract, and also names checks of the shared folder, which hold no script here
      const flow = rulesOf("flow-contract.json").filter((r) => r.op !== "custom" || fs.existsSync(path.join(scripts, "custom", `${r.check}.cjs`)));
      out.push({ file: path.dirname(file), rules: [...rulesOf("contract.json"), ...flow] });
    }
  }
  return out;
}

it("every custom script is a rule's check or required by one", () => {
  const unused = [];
  for (const { file, rules } of contracts()) {
    const dir = path.join(file, "custom");
    if (!fs.existsSync(dir)) continue;
    const reached = new Set(rules.filter((r) => r.op === "custom").map((r) => `${r.check}.cjs`));
    let grew = true;
    while (grew) {
      grew = false;
      for (const name of [...reached]) for (const [, dep] of fs.readFileSync(path.join(dir, name), "utf8").matchAll(/require\("\.\/([^"]+\.cjs)"\)/gu)) if (!reached.has(dep)) (reached.add(dep), (grew = true));
    }
    for (const name of fs.readdirSync(dir).filter((f) => f.endsWith(".cjs"))) if (!reached.has(name)) unused.push(path.relative(ROOT, path.join(dir, name)));
  }
  assert.deepEqual(unused, []);
});
