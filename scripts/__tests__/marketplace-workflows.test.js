const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { test } = require("node:test");
const yaml = require("js-yaml");

const github = (...path) => resolve(__dirname, "../../.github", ...path);
const load = (...path) => yaml.load(readFileSync(github(...path), "utf8"));
const publications = (steps) => steps.filter((step) => /marketplace publish/.test(String(step.run ?? "")));

test("the release publishes through the CLI command alone, to the remote the token action names", () => {
  const job = load("workflows", "ci.yml").jobs["publish-marketplace"];
  const [publish] = publications(job.steps);
  assert.equal(publications(job.steps).length, 1);
  assert.match(publish.run, /marketplace publish --release "\$TAG" --remote "https:\/\/github\.com\/\$OWNER\/\$REPO\.git"/);
  assert.ok(!publish.run.includes("--redirect"), "the release never redirects its remote");
  assert.equal(publish.env.OWNER, "${{ steps.app-token.outputs.owner }}");
});

test("the rehearsal publishes through the same command, redirected to a throwaway remote", () => {
  const { steps } = load("workflows", "marketplace-dry-run.yml").jobs.rehearsal;
  const [publish] = publications(steps);
  assert.equal(publications(steps).length, 1);
  assert.match(publish.run, /git init --bare "\$RUNNER_TEMP\/marketplace\.git"/);
  assert.match(publish.run, /--redirect "\$RUNNER_TEMP\/marketplace\.git"/);
});

test("the rehearsal is one job that always runs, on every pull request whatever its base", () => {
  const workflow = load("workflows", "marketplace-dry-run.yml");
  assert.deepEqual(Object.keys(workflow.jobs), ["rehearsal"], "a failed scope job would leave the required check skipped");
  assert.equal(workflow.jobs.rehearsal.if, undefined);
  assert.equal(workflow.on.pull_request?.branches, undefined, "a pull request retargeted to a stack base still gets a run");
});

test("the rehearsal decides its scope in its first step, and does its host work only inside it", () => {
  const { steps } = load("workflows", "marketplace-dry-run.yml").jobs.rehearsal;
  const [checkout, scope, ...work] = steps;
  assert.equal(checkout.with["fetch-depth"], 0);
  assert.equal(scope.id, "scope");
  assert.ok(work.length > 0);
  for (const step of work) assert.match(String(step.if), /^steps\.scope\.outputs\.rehearse == 'true'/, step.name ?? step.uses);
});

test("the rehearsal is a required check of both protected branches, under the name its job gives", () => {
  const name = load("workflows", "marketplace-dry-run.yml").jobs.rehearsal.name;
  for (const branch of ["next", "main"]) {
    const { rules } = JSON.parse(readFileSync(github("rulesets", `${branch}.json`), "utf8"));
    const required = rules.find((rule) => rule.type === "required_status_checks");
    assert.ok(required.parameters.required_status_checks.some((check) => check.context === name), branch);
  }
});

test("the host clients are pinned in their own directory, which Dependabot watches", () => {
  const { dependencies } = JSON.parse(readFileSync(github("marketplace-clients", "package.json"), "utf8"));
  for (const [client, version] of Object.entries(dependencies)) assert.match(version, /^\d+\.\d+\.\d+$/, client);
  const watched = load("dependabot.yml").updates.some(
    (update) => update["package-ecosystem"] === "npm" && update.directory === ".github/marketplace-clients"
  );
  assert.ok(watched);
});

test("the token action reads no repository file to name the distribution repository", () => {
  const steps = load("actions", "marketplace-token", "action.yml").runs.steps;
  assert.ok(!steps.some((step) => step.run !== undefined), "no script runs there");
});

test("the release and its rehearsal build the CLI and install the host clients through one action", () => {
  const jobs = [load("workflows", "ci.yml").jobs["publish-marketplace"], load("workflows", "marketplace-dry-run.yml").jobs.rehearsal];
  for (const { steps } of jobs) {
    assert.equal(steps.filter((step) => step.uses === "./.github/actions/marketplace-tooling").length, 1);
    assert.ok(!steps.some((step) => /npm ci --prefix|pnpm --dir cli/.test(String(step.run ?? ""))), "no step repeats the action's work");
  }
  const { steps } = load("actions", "marketplace-tooling", "action.yml").runs;
  assert.ok(steps.some((step) => /npm ci --prefix \.github\/marketplace-clients/.test(String(step.run ?? ""))));
  assert.ok(steps.some((step) => /pnpm --dir cli build/.test(String(step.run ?? ""))));
});

test("the token action names the distribution repository once, as the defaults of its inputs", () => {
  const { inputs, outputs, runs } = load("actions", "marketplace-token", "action.yml");
  assert.deepEqual([inputs.owner.default, inputs.repo.default], ["ai-driven-dev", "marketplaces"]);
  assert.deepEqual([outputs.owner.value, outputs.repo.value], ["${{ inputs.owner }}", "${{ inputs.repo }}"]);
  assert.ok(!JSON.stringify(runs).includes("marketplaces"), "the app token step reads the inputs, not a second spelling");
});

test("the rehearsal's scope reruns it for a change of the git code it exercises", () => {
  const { steps } = load("workflows", "marketplace-dry-run.yml").jobs.rehearsal;
  const filter = steps.find((step) => step.id === "scope").run;
  for (const path of ["cli/src/shared/domain/git/git-redirect.ts", "cli/src/shared/infrastructure/git-adapter.ts", "cli/src/shared/infrastructure/file-adapter.ts"])
    assert.ok(new RegExp(/grep -Eq '([^']+)'/.exec(filter)[1]).test(path), path);
});

test("the rehearsal checks the model variants it published, after the publication and inside its scope", () => {
  const { steps } = load("workflows", "marketplace-dry-run.yml").jobs.rehearsal;
  const check = steps.findIndex((step) => /check-variant-agents\.sh/.test(String(step.run ?? "")));
  assert.ok(check > steps.findIndex((step) => /marketplace publish/.test(String(step.run ?? ""))));
  assert.match(steps[check].run, /"\$RUNNER_TEMP\/marketplace\.git" v0\.0\.1 claude codex/);
  const filter = steps.find((step) => step.id === "scope").run;
  assert.ok(new RegExp(/grep -Eq '([^']+)'/.exec(filter)[1]).test("scripts/check-variant-agents.sh"));
});
