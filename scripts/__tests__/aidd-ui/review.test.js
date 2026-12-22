const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { describe, it, beforeEach, afterEach } = require("node:test");
const { UI, PATHS, ENGINE, makeTmp, removeTmp, filesUnder, engine, propose, writeProject } = require("../fixtures/aidd-ui/project.js");

const TASK = "aidd_docs/tasks/search";
const REVIEW = `${UI}/reviews/home-review.md`;
const STATES = ["default", "empty", "loading", "error"];

let tmp;

beforeEach(() => {
  tmp = makeTmp("aidd-ui-review-");
  writeProject(tmp);
  propose(tmp, PATHS.HOME);
});

afterEach(() => removeTmp(tmp));

/** The showcase's copy: a fenced JSON list of each record's verdicts. */
const copy = (...entries) => "```json\n" + JSON.stringify(entries, null, 2) + "\n```\n";
const home = (verdicts, version = 1) => ({ record: "home", version, verdicts: STATES.filter((state) => verdicts[state]).map((state) => ({ state, verdict: verdicts[state][0], comment: verdicts[state][1] ?? "" })) });
const allOk = Object.fromEntries(STATES.map((state) => [state, ["ok"]]));
const review = (input, ...args) => {
  const run = spawnSync(process.execPath, [ENGINE, "review", ...args, "--root", tmp], { encoding: "utf8", input });
  return { code: run.status, out: run.stdout, err: run.stderr };
};
const read = (name) => fs.readFileSync(path.join(tmp, name), "utf8");
const snapshot = () => filesUnder(tmp).map((file) => [file, fs.readFileSync(file, "utf8")]);
const refused = (input, message, ...args) => {
  const before = snapshot();
  const { code, err } = review(input, ...(args.length ? args : ["--task", TASK, "home-review"]));
  assert.equal(code, 2, err);
  assert.match(err, message);
  assert.deepEqual(snapshot(), before);
};

describe("review", () => {
  it("writes the review from the showcase's copy, a row per state, and records it in the history", () => {
    const { code, out, err } = review(copy(home({ ...allOk, default: ["revise", "button reads\nFind | not Search"] })), "--task", TASK, "home-review");
    assert.equal(code, 0, out + err);
    assert.deepEqual(JSON.parse(out), { written: REVIEW, ok: [], revise: ["home"] });
    assert.equal(
      read(REVIEW),
      [
        "---",
        "id: home-review",
        "kind: review",
        "status: validated",
        "version: 1",
        "scope: system",
        "screens: [home]",
        "---",
        "",
        "# home-review",
        "",
        "## Verdicts",
        "",
        "| Screen | State | Version | Verdict | Comment |",
        "| --- | --- | --- | --- | --- |",
        "| home | default | 1 | revise | button reads Find   not Search |",
        "| home | empty | 1 | ok | |",
        "| home | loading | 1 | ok | |",
        "| home | error | 1 | ok | |",
        "",
      ].join("\n"),
    );
    assert.ok(read(`${UI}/history.md`).includes(`| home-review | 1 | created | no | ${TASK} |`));
    assert.equal(engine("validate", tmp).status, 0, engine("validate", tmp).stdout);
  });

  it("lets the engine publish a record its review holds ok in every state", () => {
    // a published version is sealed: the change raises it, and the review judges the raised one
    assert.equal(engine("bump", "--task", TASK, "--change", "new title", "home", "--root", tmp).status, 0);
    assert.deepEqual(JSON.parse(review(copy(home(allOk, 2)), "--task", TASK, "home-review").out), { written: REVIEW, ok: ["home"], revise: [] });
    const publish = engine("publish", "home", "--root", tmp);
    assert.equal(publish.status, 0, publish.stdout + publish.stderr);
    assert.ok(read(PATHS.HOME).includes("status: validated"));
  });

  it("takes the latest of two copies of one record, and leaves a set of variants out", () => {
    const first = copy(home({ ...allOk, error: ["revise", "too red"] }));
    const second = copy({ set: "hero", variants: [{ name: "a", verdict: "ok", comment: "" }] }, home(allOk));
    assert.deepEqual(JSON.parse(review(first + "\n" + second, "--task", TASK, "home-review").out), { written: REVIEW, ok: ["home"], revise: [] });
    assert.ok(!read(REVIEW).includes("hero"));
  });

  it("names the review after the next free id when the one asked is taken", () => {
    review(copy(home(allOk)), "--task", TASK, "home-review");
    assert.equal(JSON.parse(review(copy(home(allOk)), "--task", TASK, "home-review").out).written, `${UI}/reviews/home-review-2.md`);
  });

  it("refuses verdicts for another version than the record's", () => refused(copy(home(allOk, 2)), /"home" is at version 1, the verdicts are for 2/));
  it("refuses a record with a state left without a verdict", () => refused(copy(home({ default: ["ok"], empty: ["ok"] })), /"home" has no verdict for loading, error/));
  it("refuses a state the record does not have", () => refused(copy({ record: "home", version: 1, verdicts: [...home(allOk).verdicts, { state: "offline", verdict: "ok", comment: "" }] }), /"home" has no state "offline"/));
  it("refuses a verdict to revise that says nothing to change", () => refused(copy(home({ ...allOk, empty: ["revise", " "] })), /"home" empty is to revise with no comment/));
  it("refuses a verdict that is neither ok nor revise", () => refused(copy(home({ ...allOk, empty: ["pending"] })), /"home" empty has the verdict "pending"/));
  it("refuses a record the design system does not hold", () => refused(copy({ record: "nope", version: 1, verdicts: [{ state: "default", verdict: "ok", comment: "" }] }), /no record "nope"/));
  it("refuses text that is not the showcase's copy", () => refused("home is fine", /not the showcase's copy/));
  it("refuses a copy holding no record's verdicts", () => refused(copy({ set: "hero", variants: [] }), /no verdict to write/));
  it("refuses an id that is not a review's", () => refused(copy(home(allOk)), /must end with -review/, "--task", TASK, "home"));
  it("refuses a task outside the tasks folder", () => refused(copy(home(allOk)), /must be a folder under/, "--task", "elsewhere", "home-review"));

  it("prints its usage with no id or no task", () => {
    assert.equal(review(copy(home(allOk)), "--task", TASK).code, 2);
    assert.equal(review(copy(home(allOk)), "home-review").code, 2);
  });
});
