const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const yaml = require("js-yaml");

const workflow = path.resolve(__dirname, "../../.github/workflows/dependabot-auto-merge.yml");
const job = yaml.load(fs.readFileSync(workflow, "utf8")).jobs["auto-merge"];
const { steps } = job;

test("each Dependabot ecosystem checks next every day, including weekends", () => {
  const { updates } = yaml.load(fs.readFileSync(path.resolve(__dirname, "../../.github/dependabot.yml"), "utf8"));
  for (const update of updates) {
    assert.equal(update["target-branch"], "next");
    assert.equal(update.schedule.interval, "cron");
    assert.match(update.schedule.cronjob, /^\d+ \d+ \* \* \*$/);
  }
});

// Dependabot opens security updates against the default branch, `main`, and ignores
// `target-branch`. Only `hotfix/*` may target `main`, so the run moves them to `next`
// before it approves and merges.
test("dependabot auto-merge moves a pull request on main to next before merging", () => {
  const retarget = steps.findIndex((step) => /gh pr edit --base next\b/.test(step.run ?? ""));
  const merge = steps.findIndex((step) => /gh pr merge\b/.test(step.run ?? ""));

  assert.notEqual(retarget, -1);
  assert.match(steps[retarget].if ?? "", /github\.event\.pull_request\.base\.ref == 'main'/);
  assert.ok(retarget < merge);
});

test("all signed Dependabot updates get approval and auto-merge for the same head", () => {
  assert.match(job.if, /github\.actor == 'dependabot\[bot\]'/);
  assert.match(job.if, /pull_request\.user\.login == 'dependabot\[bot\]'/);
  assert.match(job.if, /head\.repo\.full_name == github\.repository/);
  const merge = steps.find((step) => /gh pr merge\b/.test(step.run ?? ""));
  assert.equal(merge.if, undefined);
  assert.match(merge.run, /\.base\.ref == "next"/);
  assert.match(merge.run, /\.head\.sha == \$sha/);
  assert.match(merge.run, /\.commit\.verification\.verified/);
  assert.match(merge.run, /\.author\.login == "dependabot\[bot\]"/);
  assert.match(merge.run, /event=APPROVE .*commit_id="\$HEAD_SHA"/);
  assert.match(merge.run, /gh pr merge --auto --squash --match-head-commit "\$HEAD_SHA"/);
  assert.doesNotMatch(merge.run, /--admin/);
});
