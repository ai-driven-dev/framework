#!/usr/bin/env node
// Usage: stamp-kit.js <tool> <release> <cli-version> <out-dir>
//        stamp-kit.js --matrix
// Writes the kit of one coding agent from kits/aidd-sbx; --matrix lists the agents.
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const kitDir = path.resolve(__dirname, "../kits/aidd-sbx");
const targets = yaml.load(fs.readFileSync(path.join(kitDir, "targets.yaml"), "utf8"));

function stamp(tool, release, cli) {
  const target = targets[tool];
  if (target === undefined) throw new Error(`unknown target "${tool}": expected ${Object.keys(targets).join(", ")}`);

  const text = fs
    .readFileSync(path.join(kitDir, "spec.yaml"), "utf8")
    .replaceAll("@TOOL@", tool)
    .replaceAll("@RELEASE@", release)
    .replaceAll("@CLI@", cli);
  const spec = yaml.load(text);
  spec.version = release;
  if (target?.managedSettings !== true) spec.setup.install.length = 1;
  if (target?.instructions !== undefined) spec.agentInstructions.content = target.instructions;
  return spec;
}

const [first, release, cli, out] = process.argv.slice(2);
if (first === "--matrix") {
  process.stdout.write(`${JSON.stringify(Object.keys(targets))}\n`);
} else {
  const spec = stamp(first, release, cli);
  fs.mkdirSync(out, { recursive: true });
  fs.copyFileSync(path.join(kitDir, "README.md"), path.join(out, "README.md"));
  fs.writeFileSync(path.join(out, "spec.yaml"), yaml.dump(spec, { lineWidth: -1 }));
}
