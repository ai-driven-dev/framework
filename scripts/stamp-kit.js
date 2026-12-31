#!/usr/bin/env node
// Usage: stamp-kit.js <tool> <release> <cli-version> <out-dir>
//        stamp-kit.js --matrix
// Writes the kit of one coding agent from kits/aidd-sbx into <out-dir>, which a kit is named after
// and so must be called aidd-sbx-<tool>; --matrix lists the agents.
const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

const syntax = "# syntax=docker/sandbox-kit:3\n";
const kitDir = path.resolve(__dirname, "../kits/aidd-sbx");
const targets = yaml.load(fs.readFileSync(path.join(kitDir, "targets.yaml"), "utf8"));

function stamp(tool, release, cli) {
  const target = targets[tool];
  if (target === undefined) throw new Error(`unknown target "${tool}": expected ${Object.keys(targets).join(", ")}`);

  const text = fs
    .readFileSync(path.join(kitDir, "aidd-sbx.yaml"), "utf8")
    .replaceAll("@TOOL@", tool)
    .replaceAll("@RELEASE@", release)
    .replaceAll("@CLI@", cli);
  const spec = yaml.load(text);
  spec.version = release;
  const capability = (type) => spec.capabilities.find((c) => c.type.startsWith(`com.docker.sandbox/${type}@`)).config;
  if (target?.managedSettings !== true) capability("lifecycle").install.length = 1;
  if (target?.instructions !== undefined) capability("agent-context").content = target.instructions;
  return spec;
}

const [first, release, cli, out] = process.argv.slice(2);
if (first === "--matrix") {
  process.stdout.write(`${JSON.stringify(Object.keys(targets))}\n`);
} else {
  const spec = stamp(first, release, cli);
  fs.mkdirSync(out, { recursive: true });
  fs.copyFileSync(path.join(kitDir, "README.md"), path.join(out, "README.md"));
  fs.writeFileSync(path.join(out, `aidd-sbx-${first}.yaml`), syntax + yaml.dump(spec, { lineWidth: -1 }));
}
