const assert = require("node:assert/strict");
const fs = require("node:fs");
const { describe, it, beforeEach, afterEach } = require("node:test");
const flowGuides = require("../../check/generators/flow-guides.cjs");
const { scratchRoot } = require("./helpers.js");

const block = (...rows) => ["```mermaid", "flowchart TD", ...rows.map((row) => `  ${row}`), "```", ""].join("\n");
const GUIDE = "# G\n\n<!--flow:01-ship:start-->\nold\n<!--flow:01-ship:end-->\n";
const SKILL = "plugins/aidd-orchestrator/skills/01-ship";

const ROOT = block(
  'entry(["Request"])', 'frame["read actions/01-frame.md"]', 'build["read actions/02-build.md"]', 'done(["Pull request"])', 'later(["Proposed"])', 'stopped(["Run stopped"])',
  "entry --> frame", "frame -->|ready| build", "frame -->|parked| later", "frame -->|stopped| stopped",
  "build -->|built| done", "build -->|refused| frame", "build -->|stopped| stopped",
);
const FRAME = block(
  'entry(["Request"])', 'take["Tell a ticket from a request"]', 'ticket[["/aidd-pm:01-ticket-info on the ticket"]]', 'spec[["/aidd-pm:04-spec into spec.md"]]', 'approve(("Wait for contract approval"))', 'ready(["Ready"])', 'parked(["Parked"])', 'stopped(["Stopped"])',
  "entry --> take", "take -->|ticket| ticket", "take -->|request| spec", "take -->|empty| stopped", "ticket --> spec", "spec --> approve", "approve -->|approved| ready", "approve -->|later| parked", "approve -->|refused| take",
);
const BUILD = block(
  'entry(["Spec"])', 'code[["executor agent runs /aidd-dev:02-implement, committing with /aidd-vcs:01-commit"]]', 'one[["reviewer agent runs /aidd-dev:05-review as product"]]', 'two[["reviewer agent runs /aidd-dev:05-review as quality"]]', 'merge["Merge"]', 'built(["Built"])', 'refused(["Refused"])', 'stopped(["Stopped"])',
  "entry --> code", "code --> one & two", "one & two --> merge", "merge -->|ok| built", "merge -->|ko| refused", "merge -->|stop| stopped",
);

let root, at, write;
const text = () => fs.readFileSync(at("docs/GUIDES.md"), "utf8");
const generate = () => {
  flowGuides.run({ root, write: true });
  return text();
};

beforeEach(() => {
  ({ root, at, write } = scratchRoot("flow-guides-"));
  write("docs/GUIDES.md", GUIDE);
  write(`${SKILL}/SKILL.md`, `# Ship\n\n${ROOT}`);
  write(`${SKILL}/actions/01-frame.md`, `# 01 - Frame\n\n${FRAME}`);
  write(`${SKILL}/actions/02-build.md`, `# 02 - Build\n\n${BUILD}`);
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

describe("flow guides generator", () => {
  it("reports a stale guide and writes nothing, then writes it fresh", () => {
    assert.deepEqual(flowGuides.run({ root, write: false }), ["docs/GUIDES.md"]);
    assert.equal(text(), GUIDE);
    generate();
    assert.deepEqual(flowGuides.run({ root, write: false }), []);
  });

  it("frames each phase around the skills, agents and approvals it holds", () => {
    const guide = generate();
    assert.match(guide, /subgraph frame \["1\. Frame"\]/u);
    assert.match(guide, /frame-spec\["\/aidd-pm:04-spec"\]:::skill/u);
    assert.match(guide, /frame-approve\(\["You approve the contract"\]\):::you/u);
    assert.match(guide, /build-code\["<b>executor agent<\/b><br\/>\/aidd-dev:02-implement<br\/>\/aidd-vcs:01-commit"\]:::agent/u);
  });

  it("keeps the order of the calls across the steps it leaves out, and what runs in parallel", () => {
    const guide = generate();
    assert.match(guide, /frame-ticket --> frame-spec\n/u);
    assert.match(guide, /build-code --> build-one\n/u);
    assert.match(guide, /build-code --> build-two\n/u);
    assert.doesNotMatch(guide, /Tell a ticket|build-merge|frame-approve --> frame-/u);
  });

  it("declares the phases last first, the order GitHub's layout draws downward despite the ways back", () => {
    const guide = generate();
    assert.ok(guide.indexOf("subgraph build ") < guide.indexOf("subgraph frame "));
  });

  it("stacks a phase too long for one line", () => {
    assert.match(generate(), /subgraph frame [^\n]+\n {4}direction LR/u);
    write(`${SKILL}/actions/01-frame.md`, `# 01 - Frame\n\n${FRAME.replace("approve((", 'plan[["/aidd-dev:01-plan"]]\n  approve((').replace("spec --> approve", "spec --> plan\n  plan --> approve")}`);
    assert.match(generate(), /subgraph frame [^\n]+\n {4}direction TB/u);
  });

  it("marks a call some runs skip as optional", () => {
    assert.match(generate(), /frame-ticket\["\/aidd-pm:01-ticket-info"\]:::skillOpt/u);
  });

  it("keeps a call solid when only the way back skips it", () => {
    write(`${SKILL}/actions/02-build.md`, `# 02 - Build\n\n${BUILD.replace('merge["Merge"]', 'merge["Merge"]\n  open[["/aidd-vcs:02-pull-request"]]').replace("merge -->|ok| built", "merge -->|ok| open\n  open --> built")}`);
    assert.match(generate(), /build-open\["\/aidd-vcs:02-pull-request"\]:::skill/u);
  });

  it("tells apart two calls of one skill by the lens each takes", () => {
    assert.match(generate(), /<b>reviewer agent<\/b><br\/>\/aidd-dev:05-review<br\/>as quality/u);
  });

  it("draws the way back, names a side exit and leaves the stops out", () => {
    const guide = generate();
    assert.match(guide, /entry --> frame\n/u);
    assert.match(guide, /frame --> build\n/u);
    assert.match(guide, /build -\. "refused" \.-> frame\n/u);
    assert.match(guide, /frame -\. "parked" \.-> later\n/u);
    assert.doesNotMatch(guide, /stopped/u);
  });

  it("shows its own steps, decisions aside, for a phase that calls nothing", () => {
    write(`${SKILL}/actions/01-frame.md`, `# 01 - Frame\n\n${FRAME.replace(/\[\[("[^"]+")\]\]/gu, "[$1]").replaceAll("/aidd-pm:", "")}`);
    const guide = generate();
    assert.match(guide, /frame-spec\["04-spec"\]:::step/u);
    assert.doesNotMatch(guide, /Tell a ticket/u);
  });

  it("leaves out the report a step writes, an empty one included", () => {
    const steps = FRAME.replace(/\[\[("[^"]+")\]\]/gu, "[$1]").replaceAll("/aidd-pm:", "").replace("into spec.md", "of each group, or none, into spec.md");
    write(`${SKILL}/actions/01-frame.md`, `# 01 - Frame\n\n${steps}`);
    assert.match(generate(), /frame-spec\["04-spec of each group"\]:::step/u);
  });

  it("keeps a step that can only go on or stop the run", () => {
    const steps = FRAME.replace(/\[\[("[^"]+")\]\]/gu, "[$1]").replaceAll("/aidd-pm:", "").replace("spec --> approve", "spec -->|ok| approve\n  spec -->|ko| stopped");
    write(`${SKILL}/actions/01-frame.md`, `# 01 - Frame\n\n${steps}`);
    assert.match(generate(), /frame-spec\["04-spec"\]:::step/u);
  });

  it("keeps an agent an agent when some runs skip it", () => {
    write(`${SKILL}/actions/01-frame.md`, `# 01 - Frame\n\n${FRAME.replace("/aidd-pm:01-ticket-info on", "explorer agent runs /aidd-pm:01-ticket-info on")}`);
    assert.match(generate(), /frame-ticket\[[^\n]+:::agentOpt/u);
  });

  it("says what an agent does when it runs no skill for it", () => {
    write(`${SKILL}/actions/02-build.md`, `# 02 - Build\n\n${BUILD.replace("runs /aidd-dev:02-implement, committing", "makes the change, committing")}`);
    assert.match(generate(), /<b>executor agent<\/b><br\/>makes the change<br\/>\/aidd-vcs:01-commit"/u);
  });

  it("reports a flow the guide has no place for", () => {
    write("docs/GUIDES.md", "# G\n");
    const [result] = flowGuides.run({ root, write: false });
    assert.match(result.problem, /01-ship/u);
  });

  it("reports a place for a flow that is gone", () => {
    write("docs/GUIDES.md", `${GUIDE}<!--flow:09-gone:start-->\n<!--flow:09-gone:end-->\n`);
    const [result] = flowGuides.run({ root, write: false });
    assert.match(result.problem, /09-gone/u);
  });

  it("does nothing without a guide", () => {
    fs.rmSync(at("docs/GUIDES.md"));
    assert.deepEqual(flowGuides.run({ root, write: true }), []);
  });
});
