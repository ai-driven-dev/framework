const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const yaml = require("js-yaml");

const root = path.resolve(__dirname, "../..");

// `{files}` is the output of a `files:` command. Without one, lefthook skips the job on POSIX
// ("no files for inspection") and fails it on Windows ("exec: no command"): the job never runs.
test("every {files} in lefthook.yml has a files command to fill it", () => {
  const config = yaml.load(fs.readFileSync(path.join(root, "lefthook.yml"), "utf8"));
  const offenders = [];
  let scanned = 0;

  for (const [hook, def] of Object.entries(config)) {
    for (const [name, command] of Object.entries(def?.commands ?? {})) {
      scanned++;
      const filled = command.files !== undefined || def.files !== undefined;
      const usesFiles = String(command.run ?? "").includes("{files}");
      if (usesFiles && !filled) offenders.push(`${hook}/${name}`);
    }
  }

  assert.ok(scanned > 0, "no `commands:` run found in lefthook.yml");
  assert.deepEqual(offenders, []);
});
