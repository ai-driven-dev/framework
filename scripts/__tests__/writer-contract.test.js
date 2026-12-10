const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { describe, it, beforeEach, afterEach } = require("node:test");

const SKILLS = path.resolve(__dirname, "../../plugins/aidd-context/skills");

/** Each writer refuses a request whose canonical file breaks its skill contract, with or without --plan, and writes nothing. */
const WRITERS = {
  agent: {
    script: "06-agent-generate/scripts/write-agent.cjs",
    tools: "claude,cursor",
    valid: { name: "scout", description: "Finds files. Use to locate code.", body: "# Role\n\nFind.\n\n# Behavior\n\nRead only.\n\n# Output\n\nPaths.\n" },
    broken: { name: "scout", description: "Finds files.", body: "# Role\n\nFind.\n\n# Behavior\n\nRead only.\n\n# Output\n\nPaths.\n" },
    canonical: ".claude/agents/scout.md",
    finding: /^\.claude\/agents\/scout\.md:\d+ AGENT-03 /mu,
  },
  command: {
    script: "07-command-generate/scripts/write-command.cjs",
    tools: "claude,cursor",
    valid: { name: "run", description: "Runs it", body: "# Run\n\nGo.\n\n1. Do.\n" },
    broken: { name: "run", description: "Runs it", body: "Go.\n" },
    canonical: ".claude/commands/run.md",
    finding: /^\.claude\/commands\/run\.md:\d+ COMMAND-01 /mu,
  },
  rule: {
    script: "05-rule-generate/scripts/write-rule.cjs",
    tools: "cursor",
    valid: { category: "01-standards", slug: "1-naming", description: "Naming", body: "# Naming\n\n- Keep names clear.\n" },
    broken: { category: "01-standards", slug: "1-naming", description: "Naming", body: "# Naming\n\n- {{requirement}}\n" },
    canonical: "aidd_docs/rules/01-standards/1-naming.md",
    finding: /^aidd_docs\/rules\/01-standards\/1-naming\.md:\d+ RULE-01 /mu,
  },
};

const tree = (dir) => fs.readdirSync(dir, { recursive: true }).sort();

for (const [kind, spec] of Object.entries(WRITERS)) {
  describe(`${kind} writer contract`, () => {
    let project;
    let temp;
    beforeEach(() => {
      project = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `aidd-contract-${kind}-`)));
      temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `aidd-contract-temp-${kind}-`)));
    });
    afterEach(() => {
      fs.rmSync(project, { recursive: true, force: true });
      fs.rmSync(temp, { recursive: true, force: true });
    });

    const run = (request, ...extra) => {
      const result = spawnSync(process.execPath, [path.join(SKILLS, spec.script), "--project", project, "--tools", spec.tools, "--input", "-", ...extra], {
        input: JSON.stringify(request),
        encoding: "utf8",
        // A private temporary folder: other test files render into the shared one at the same time.
        env: { ...process.env, TMPDIR: temp, TEMP: temp, TMP: temp },
      });
      return { code: result.status, out: JSON.parse(result.stdout) };
    };

    for (const extra of [[], ["--plan"]]) {
      it(`refuses a request breaking the contract${extra.length ? " under --plan" : ""}`, () => {
        const { code, out } = run(spec.broken, ...extra);
        assert.equal(code, 1);
        assert.equal(out.error.code, "REFUSED");
        assert.ok(out.error.message.startsWith(`The request breaks the ${kind} contract; fix it, then write again:\n`), out.error.message);
        assert.match(out.error.message, spec.finding);
        assert.ok(!out.error.message.includes(temp), "no temporary path");
        assert.deepEqual(tree(project), []);
        assert.deepEqual(fs.readdirSync(temp), [], "temporary render removed");
      });
    }

    it("writes a valid request", () => {
      const { code, out } = run(spec.valid);
      assert.equal(code, 0, JSON.stringify(out));
      assert.ok(fs.existsSync(path.join(project, spec.canonical)));
    });
  });
}
