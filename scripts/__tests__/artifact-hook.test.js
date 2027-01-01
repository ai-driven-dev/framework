const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { readHookOutput } = require("../lib/hook-output.cjs");
const { captured } = require("../lib/captured-payload.cjs");

const REPO = path.resolve(__dirname, "../..");
const RUNTIME = path.join(REPO, "cli/assets/hooks-runtime");
const HOSTS = ["claude", "codex", "copilot", "cursor", "opencode"];
const BRIDGED = new Set(["opencode"]);
const SESSION = "00000000-0000-4000-8000-000000000000";

// The project's own git must never be reached from a temp project.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_") && key !== "CLAUDE_PROJECT_DIR"));

const made = [];
test.after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

function tempDir(prefix) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

/** A plugin's generated hooks folder with one host's adapter where the build puts it. */
const installed = new Map();
function install(plugin, host, dir) {
  fs.cpSync(path.join(REPO, "plugins", plugin, "hooks"), dir, { recursive: true });
  const adapter = BRIDGED.has(host)
    ? fs.readFileSync(path.join(RUNTIME, "host-bridge.cjs"), "utf8").replace('const HOST = "unstamped";', `const HOST = "${host}";`)
    : fs.readFileSync(path.join(RUNTIME, `host-${host}.cjs`), "utf8");
  fs.writeFileSync(path.join(dir, "lib/host.cjs"), adapter);
  return dir;
}
function hookFor(plugin, host) {
  const key = `${plugin}/${host}`;
  if (!installed.has(key)) installed.set(key, install(plugin, host, path.join(tempDir(`artifact-hook-${plugin}-${host}-`), "hooks")));
  return installed.get(key);
}

/** Runs `fn` with one file of the plugin's claude install rewritten by `transform`: safe only while tests run serially. */
function withPatchedInstall(plugin, rel, transform, fn) {
  const file = path.join(hookFor(plugin, "claude"), rel);
  const original = fs.readFileSync(file, "utf8");
  fs.writeFileSync(file, transform(original));
  try {
    return fn();
  } finally {
    fs.writeFileSync(file, original);
  }
}

const FILES = {
  claude: { start: "claude-SessionStart.json", post: "claude-PostToolUse.json", stop: "claude-Stop.json" },
  codex: { start: "codex-SessionStart.json", post: "codex-PostToolUse.json", stop: "codex-Stop.json" },
  copilot: { start: "copilot-SessionStart.json", post: "copilot-PostToolUse.json", stop: "copilot-Stop.json" },
  cursor: { start: "cursor-sessionStart.json", post: "cursor-postToolUse.json", stop: "cursor-stop.json" },
};
const patch = (rel) => `*** Begin Patch\n*** Add File: ${rel}\n+x\n*** End Patch\n`;

function startPayload(host, root) {
  if (BRIDGED.has(host)) return { hook_event_name: "SessionStart", session_id: SESSION, cwd: root };
  return captured(FILES[host].start, 0, root);
}

/** A PostToolUse writing `rel` (project-relative), in the host's own shape, reported from `cwd`. */
function writePayload(host, root, rel, cwd = root) {
  if (BRIDGED.has(host)) return { hook_event_name: "PostToolUse", session_id: SESSION, cwd, tool_name: "write", tool_input: { filePath: path.join(root, rel), content: "x" } };
  const payload = captured(FILES[host].post, 0, root);
  payload.cwd = cwd;
  if (host === "codex") payload.tool_input.command = patch(rel);
  else if (host === "copilot") payload.tool_input = patch(rel);
  else payload.tool_input.file_path = path.join(root, rel);
  return payload;
}

/** A PostToolUse running a shell command (the captured one unless `command` is given): no file. */
function shellPayload(host, root, command) {
  if (BRIDGED.has(host)) return { hook_event_name: "PostToolUse", session_id: SESSION, cwd: root, tool_name: "bash", tool_input: { command: command ?? "node write.cjs" } };
  const payload = captured(FILES[host].post, 1, root);
  if (command !== undefined) payload.tool_input.command = command;
  return payload;
}

function stopPayload(host, root, { active = false } = {}) {
  if (BRIDGED.has(host)) return { hook_event_name: "Stop", session_id: SESSION, cwd: root, ...(active ? { stop_hook_active: true } : {}) };
  const payload = captured(FILES[host].stop, 0, root);
  if (active) {
    if (host === "cursor") payload.loop_count = 1;
    else payload.stop_hook_active = true;
  }
  return payload;
}

function fixtureGit(cwd, ...args) {
  const config = ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null"];
  const result = spawnSync("git", [...config, ...args], { cwd, env: ENV, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

/** A git on PATH that logs each call's arguments, one line per call, then runs the real one. */
function loggingGit() {
  const bin = tempDir("artifact-logging-git-");
  const log = path.join(bin, "calls.log");
  const real = spawnSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();
  fs.writeFileSync(path.join(bin, "git"), `#!/bin/sh\necho "$*" >> "${log}"\nexec "${real}" "$@"\n`, { mode: 0o755 });
  const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, "utf8").split("\n").filter(Boolean) : []);
  return { env: { PATH: `${bin}${path.delimiter}${process.env.PATH}` }, calls };
}

/** One hook run in its own system temp folder: nothing a run leaves there may reach another. */
function run(plugin, host, goal, payload, { tmp, cwd = os.tmpdir(), dir = hookFor(plugin, host), env = {} }) {
  // aidd-context has one Stop entry: memory.cjs answers the turn end and carries the findings.
  const args = plugin === "aidd-context" && goal === "check" ? ["memory.cjs", "sync"] : ["artifacts.cjs", goal];
  const result = spawnSync(process.execPath, [path.join(dir, args[0]), args[1]], {
    input: typeof payload === "string" ? payload : JSON.stringify(payload),
    encoding: "utf8",
    cwd,
    env: { ...ENV, TMPDIR: tmp, TEMP: tmp, TMP: tmp, ...env },
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

/**
 * A session in a fresh project, a git repository unless `git` is false: `files` written over it; each step is one
 * hook run that must exit 0 and write nothing to stderr, since the hook turns a crash into silence.
 */
function session(plugin, host, files = {}, { env = {}, git = true, dir = hookFor(plugin, host), root = tempDir("artifact-project-"), tmp = tempDir("artifact-state-") } = {}) {
  if (git) fixtureGit(root, "init", "--quiet");
  const put = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  };
  for (const [rel, text] of Object.entries(files)) put(rel, text);
  const step = (goal, payload) => {
    const result = run(plugin, host, goal, payload, { tmp, env, dir });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    return result.stdout;
  };
  return {
    root,
    tmp,
    put,
    /** Writes `rel` as a writer no PostToolUse names, after the session start whatever the clock resolution. */
    putAfterStart: (rel, text) => {
      put(rel, text);
      past(path.join(root, rel), -60);
    },
    /** The session's state file ending in `suffix`, wherever this copy keeps its state. */
    state: (suffix) => {
      const rel = fs.readdirSync(tmp, { recursive: true }).map(String).find((name) => path.basename(name) === `${SESSION}${suffix}`);
      assert.ok(rel, `no ${suffix} state`);
      return path.join(tmp, rel);
    },
    start: () => step("start", startPayload(host, root)),
    wrote: (rel, { cwd, agent } = {}) => step("mark", { ...writePayload(host, root, rel, cwd), ...(agent ? { agent_id: agent } : {}) }),
    shell: (command, { agent } = {}) => step("mark", { ...shellPayload(host, root, command), ...(agent ? { agent_id: agent } : {}) }),
    /** Claude Code's captured end of the subagent `agent`. */
    subagentStop: (agent, { active = false } = {}) => step("check", { ...captured("claude-SubagentStop.json", active ? 1 : 0, root), agent_id: agent }),
    /** `running`: the background subagents Claude Code lists as still at work. */
    stop: ({ active, cwd = root, running } = {}) => step("check", { ...stopPayload(host, cwd, { active }), ...(running ? { background_tasks: running.map((id) => ({ id, type: "subagent", status: "running" })) } : {}) }),
  };
}

/** A session whose project is committed before it starts, so its start has a commit to remember. */
function committedSession(plugin, { files = { "aidd_docs/tasks/README.md": "x\n" }, start = true, env } = {}) {
  const s = session(plugin, "claude", files, { env });
  fixtureGit(s.root, "add", "-A");
  fixtureGit(s.root, "commit", "--quiet", "-m", "base");
  if (start) {
    s.start();
    afterClockTick();
  }
  return s;
}

/** Lets the clock move past what came before: the next write is newer at any clock resolution. */
const afterClockTick = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
const past = (file, seconds) => fs.utimesSync(file, new Date(Date.now() - seconds * 1000), new Date(Date.now() - seconds * 1000));

const TEMPLATE_LINE = /^\S+ template: /u;

/** The finding lines a Stop answered after its fix hint, whatever the host; null if none. */
function lines(stdout) {
  const { answer: text } = readHookOutput(stdout);
  if (text === "") return null;
  const answer = JSON.parse(text);
  assert.equal(text.split("\n").length, 1, "one answer per turn");
  const [hint, ...found] = (answer.reason ?? answer.followup_message).split("\n");
  assert.match(hint, /^These files break their AIDD contract\. /u, "the answer opens with the fix hint");
  assert.match(hint, /last message again, whole/u, "what the user had to read before the fix stays the turn's last message");
  return found.filter((line) => !TEMPLATE_LINE.test(line));
}

/** The `<file> template: <absolute path>` lines of a Stop answer; empty if none. */
function templateLines(stdout) {
  const { answer: text } = readHookOutput(stdout);
  const answer = JSON.parse(text);
  return (answer.reason ?? answer.followup_message).split("\n").filter((line) => TEMPLATE_LINE.test(line));
}

/** Whether a finding line is on `file`. */
const judged = (found, file) => found?.some((line) => line.startsWith(`${file}:`)) ?? false;
/** Whether there are finding lines, all on `file`. */
const judgedAlone = (found, file) => (found?.length ?? 0) > 0 && found.every((line) => line.startsWith(`${file}:`));

const PHASE = "aidd_docs/tasks/x/phase-1.md";
const PLAN = "aidd_docs/tasks/x/plan.md";
const STORY = "aidd_docs/backlog/stories/s.md";
const BROKEN_STORY = "# Story\n";
const GOOD_STORY = "---\ntype: story\nstatus: proposed\n---\n\n# Story: Pay\n\n**As** a buyer\n**I want** to pay\n**So that** I own it\n\n## Acceptance\n\n- the order is paid\n";
const OLD_STORY = GOOD_STORY.replace("status: proposed", "status: weird");
const STATUS_LINE = /^aidd_docs\/backlog\/stories\/s\.md:3 STORY-01 front matter "status"/u;
const PLAN_ASSETS = path.join(REPO, "plugins/aidd-dev/skills/01-plan/assets");
/** A plan file filled from its template: comments dropped, one phase, one new module. */
const filled = (name) =>
  fs
    .readFileSync(path.join(PLAN_ASSETS, name), "utf8")
    .split("\n")
    .filter((line) => !line.startsWith("<!--"))
    .join("\n")
    .replace(/\n{3,}/gu, "\n\n")
    .replace(/^\| 2 .*\n/mu, "")
    .replace(/\{\{module\/\}\} \{\{mark\}\}/u, "src/ ✅")
    .replace(/## Wireframe[\s\S]*?(?=## Tasks)/u, "")
    .replace(/\{\{number\}\}/gu, "1")
    .replace(/\{\{url\}\}/gu, "https://example.test")
    .replace(/\{\{[^}]*\}\}/gu, "x");
const GOOD_PHASE = filled("phase-template.md");
const GOOD_PLAN = filled("plan-template.md");
/** A plan whose finding the team committed: a section renamed away from the template. */
const HELD_PLAN = GOOD_PLAN.replace("## Impact", "## Impakt");
const REVIEW_TASK = "aidd_docs/tasks/cart";
const REVIEW = `${REVIEW_TASK}/review.md`;
const OTHER_REVIEW = "aidd_docs/tasks/pay/review.md";
const RAW_REVIEW = fs.readFileSync(path.join(REPO, "plugins/aidd-dev/skills/05-review/assets/review-template.md"), "utf8");

test.describe("every host: the turn-end answer", () => {
  for (const host of HOSTS) {
    test(`${host}: a file the turn wrote and broke is answered at its end`, () => {
      const s = session("aidd-dev", host, { [PLAN]: "# Plan\n", [PHASE]: "# nope\n" });
      s.start();
      s.wrote(PHASE);

      const found = lines(s.stop());

      assert.ok(judged(found, PHASE), String(found));
    });

    test(`${host}: a continued turn's end answers nothing and consumes the turn's marks`, () => {
      const s = session("aidd-pm", host, { [STORY]: BROKEN_STORY });
      s.start();
      s.wrote(STORY);

      const continued = s.stop({ active: true });
      const next = s.stop();

      assert.equal(continued, "");
      assert.equal(next, "");
    });
  }
});

test.describe("the end of a subagent", () => {
  const A = "a0000000000000001";
  const B = "a0000000000000002";
  const started = () => {
    const s = session("aidd-dev", "claude", { [REVIEW]: "# nope\n", [OTHER_REVIEW]: "# nope\n" });
    s.start();
    return s;
  };

  test("a subagent is told of the report it broke, and of no other agent's", () => {
    const s = started();
    s.wrote(REVIEW, { agent: A });
    s.wrote(OTHER_REVIEW, { agent: B });

    assert.ok(judgedAlone(lines(s.subagentStop(A)), REVIEW));
    assert.ok(judgedAlone(lines(s.subagentStop(B)), OTHER_REVIEW));
  });

  test("a subagent is not told of a report the main session wrote", () => {
    const s = started();
    s.wrote(REVIEW);

    assert.equal(s.subagentStop(A), "");
  });

  test("a report its subagent left broken is still told to the main session", () => {
    const s = started();
    s.wrote(REVIEW, { agent: A });
    s.subagentStop(A);

    assert.equal(s.subagentStop(A, { active: true }), "");
    assert.ok(judgedAlone(lines(s.stop()), REVIEW));
  });

  test("a subagent's shell call is judged on the files its command names, never on another's", () => {
    const s = started();
    s.putAfterStart(REVIEW, "# nope\n");
    s.putAfterStart(OTHER_REVIEW, "# nope\n");
    s.shell(`node write.cjs ${REVIEW}`, { agent: A });

    assert.ok(judgedAlone(lines(s.subagentStop(A)), REVIEW));
  });

  test("a subagent whose host names no agent is told nothing", () => {
    const s = started();
    s.wrote(REVIEW);

    assert.equal(s.subagentStop(undefined), "");
  });

  for (const active of [false, true]) {
    test(`the main session's ${active ? "continued " : ""}end leaves a running subagent's report to that subagent`, () => {
      const s = started();
      s.wrote(REVIEW, { agent: A });

      assert.equal(s.stop({ active, running: [A] }), "");
      assert.ok(judgedAlone(lines(s.subagentStop(A)), REVIEW));
      assert.ok(judgedAlone(lines(s.stop()), REVIEW));
    });
  }

  test("what the main session wrote while a subagent ran is judged once none runs", () => {
    const s = started();
    s.wrote(REVIEW);

    assert.equal(s.stop({ running: [A] }), "");
    assert.ok(judgedAlone(lines(s.stop()), REVIEW));
  });

  test("the main session's shell call does not bring it a running subagent's report", () => {
    const s = started();
    s.putAfterStart(REVIEW, "# nope\n");
    s.wrote(REVIEW, { agent: A });
    s.shell();

    assert.equal(s.stop({ running: [A] }), "");
  });

  test("a file a running subagent's shell call wrote before the main session's end is still judged", () => {
    const s = session("aidd-dev", "claude", {});
    s.start();
    afterClockTick();
    s.put(REVIEW, "# nope\n");
    s.shell(`node write.cjs ${REVIEW}`, { agent: A });
    afterClockTick();
    s.stop({ running: [A] });

    assert.ok(judgedAlone(lines(s.subagentStop(A)), REVIEW));
  });

  test("aidd-dev checks the reports at a subagent's end", () => {
    const { hooks } = JSON.parse(fs.readFileSync(path.join(REPO, "plugins/aidd-dev/hooks/hooks.json"), "utf8"));
    assert.deepEqual(hooks.SubagentStop, hooks.Stop);
  });
});

test.describe("answer format", () => {
  /** A session whose turn wrote 30 stories breaking one rule each. */
  function thirtyBrokenStories() {
    const rels = Array.from({ length: 30 }, (_, i) => `aidd_docs/backlog/stories/s${i}.md`);
    const s = session("aidd-pm", "claude", Object.fromEntries(rels.map((rel) => [rel, OLD_STORY])));
    s.start();
    for (const rel of rels) s.wrote(rel);
    return s;
  }

  test("a finding line reads file:line rule fix", () => {
    const s = session("aidd-dev", "claude", { [PLAN]: "# Plan\n", [PHASE]: "# nope\n" });
    s.start();
    s.wrote(PHASE);

    const found = lines(s.stop());

    assert.ok(found?.length > 0, String(found));
    for (const line of found) assert.match(line, /^aidd_docs\/tasks\/x\/phase-1\.md:\d+ (PLAN|IMPLEMENT)-\d\d \S/u);
  });

  test("an answer holds at most 20 finding lines, then one line counting the rest", () => {
    const s = thirtyBrokenStories();

    const found = lines(s.stop());

    assert.equal(found.length, 21, String(found));
    assert.match(found[20], /^\+10 more/u);
  });

  test("template lines name only the files the answer shows", () => {
    const s = thirtyBrokenStories();

    const stdout = s.stop();

    const shown = new Set(lines(stdout).map((line) => line.split(":")[0]));
    const named = templateLines(stdout).map((line) => line.split(" ")[0]);
    assert.ok(named.length > 0, "the shown stories name their template");
    for (const file of named) assert.ok(shown.has(file), file);
  });

  test("a failing templated file names its template once, by an absolute path that exists", () => {
    const review = "aidd_docs/tasks/x/review.md";
    const s = session("aidd-dev", "claude", { [review]: "# nope\n\n## Stray\n" });
    s.start();
    s.wrote(review);

    const stdout = s.stop();

    assert.ok(lines(stdout).length > 1, "several findings, one template line");
    const expected = path.join(hookFor("aidd-dev", "claude"), "lib/contracts/05-review/assets/review-template.md");
    assert.deepEqual(templateLines(stdout), [`${review} template: ${expected}`]);
    assert.ok(fs.existsSync(expected));
  });

  test("a finding whose rule names no template gets no template line", () => {
    const s = session("aidd-dev", "claude", { [PLAN]: GOOD_PLAN, [PHASE]: `${GOOD_PHASE}\nRun \`pnpm test\`.\n` });
    s.start();
    s.wrote(PHASE);

    const stdout = s.stop();

    assert.ok(judged(lines(stdout), PHASE), "the phase is answered");
    assert.deepEqual(templateLines(stdout), []);
  });
});

test.describe("which written files are judged", () => {
  test("a written file that meets its contract is silent", () => {
    const s = session("aidd-pm", "claude", { [STORY]: GOOD_STORY });
    s.start();
    s.wrote(STORY);

    const answer = s.stop();

    assert.equal(answer, "");
  });

  test("a written phase with no plan.md above it is silent", () => {
    const s = session("aidd-dev", "claude", { [PHASE]: "# nope\n" });
    s.start();
    s.wrote(PHASE);

    const answer = s.stop();

    assert.equal(answer, "");
  });

  test("a finding on a plan.md the turn did not write is dropped", () => {
    const s = session("aidd-dev", "claude", { [PLAN]: HELD_PLAN, [PHASE]: GOOD_PHASE });
    s.start();
    s.wrote(PHASE);

    const answer = s.stop();

    assert.equal(answer, "");
  });

  test("a file the turn wrote is still judged when its shell scan does not see it", () => {
    const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY });
    past(path.join(s.root, STORY), 3600);
    s.start();
    s.wrote(STORY);
    s.shell();

    const found = lines(s.stop());

    assert.ok(judged(found, STORY), String(found));
  });

  // Only the hosts whose writer output passes the shared contract unchanged are in scope.
  test("aidd-context judges the rules, skills, agents and commands of every host it covers, and no other file", () => {
    const inScope = [
      "aidd_docs/rules/x/r.md",
      ".claude/skills/s/SKILL.md",
      ".kiro/skills/s/SKILL.md",
      ".claude/agents/a.md",
      ".cursor/agents/a.md",
      ".opencode/agents/a.md",
      ".kilo/agents/a.md",
      ".kiro/agents/a.md",
      ".github/agents/a.agent.md",
      ".agents/agents/a/agent.md",
      ".claude/commands/c.md",
      ".github/prompts/c.prompt.md",
      ".opencode/commands/c.md",
      ".kilo/commands/c.md",
    ];
    const outOfScope = [".cursor/commands/c.md", ".cursor/rules/x.mdc", ".codex/agents/a.toml", ".codex/prompts/p.toml"];
    const all = [...inScope, ...outOfScope];
    const s = session("aidd-context", "claude", contextFiles(Object.fromEntries(all.map((rel) => [rel, "# nope\n"]))));
    s.start();

    // one turn per file: an agent alone holds 6 findings, and an answer shows 20
    const found = Object.fromEntries(all.map((rel) => [rel, (s.wrote(rel), lines(s.stop()))]));

    for (const rel of inScope) assert.ok(judged(found[rel], rel), rel);
    for (const rel of outOfScope) assert.equal(found[rel], null, rel);
  });
});

test.describe("what the session already broke", () => {
  test("a committed file the turn edits is answered only for what the turn broke in it", () => {
    const s = committedSession("aidd-pm", { files: { [STORY]: OLD_STORY } });
    s.put(STORY, OLD_STORY.replace("## Acceptance", "## Acceptanze"));
    s.wrote(STORY);

    const found = lines(s.stop());

    assert.ok(found?.length > 0, "the turn's break is answered");
    assert.ok(found.every((line) => !STATUS_LINE.test(line)), String(found));
  });

  test("a finding the base held stays unanswered when an edit above it moves its line", () => {
    const s = committedSession("aidd-dev", { files: { [PLAN]: HELD_PLAN, [PHASE]: GOOD_PHASE } });
    s.put(PLAN, HELD_PLAN.replace(/^(# .*\n)/mu, "$1\nOne more line.\n"));
    s.wrote(PLAN);

    const answer = s.stop();

    assert.equal(answer, "");
  });

  test("a finding the base held twice is answered once when the turn adds it a third time", () => {
    const long = `${"y".repeat(210)}\n\n`;
    const s = committedSession("aidd-dev", { files: { [PLAN]: GOOD_PLAN, [PHASE]: `${GOOD_PHASE}\n${long.repeat(2)}` } });
    s.put(PHASE, `${GOOD_PHASE}\n${long.repeat(3)}`);
    s.wrote(PHASE);

    const found = lines(s.stop());

    assert.equal(found?.length, 1, String(found));
  });

  test("a committed file the turn breaks, then commits, is answered against the commit the session started on", () => {
    const s = committedSession("aidd-pm", { files: { [STORY]: GOOD_STORY } });
    s.put(STORY, OLD_STORY);
    fixtureGit(s.root, "commit", "--quiet", "-am", "turn");
    s.shell("git commit -am turn");

    const found = lines(s.stop());

    assert.ok(found?.some((line) => STATUS_LINE.test(line)), String(found));
  });

  test("a compaction's second start keeps the commit the session started on", () => {
    const s = committedSession("aidd-pm", { files: { [STORY]: GOOD_STORY } });
    s.put(STORY, OLD_STORY);
    fixtureGit(s.root, "commit", "--quiet", "-am", "turn");
    s.start();
    s.wrote(STORY);

    const found = lines(s.stop());

    assert.ok(found?.some((line) => STATUS_LINE.test(line)), String(found));
  });

  test("a committed report the turn moves keeps its old findings unanswered", () => {
    const s = committedSession("aidd-refine", { files: { "docs/a/x-shadow-report.md": "# nope\n" } });
    fs.mkdirSync(path.join(s.root, "docs/b"));
    fs.renameSync(path.join(s.root, "docs/a/x-shadow-report.md"), path.join(s.root, "docs/b/x-shadow-report.md"));
    s.wrote("docs/b/x-shadow-report.md");

    const answer = s.stop();

    assert.equal(answer, "");
  });

  test("a committed plan folder the turn moves keeps its old findings unanswered", () => {
    const s = committedSession("aidd-dev", { files: { [PLAN]: HELD_PLAN, [PHASE]: GOOD_PHASE } });
    fs.mkdirSync(path.join(s.root, "aidd_docs/done"));
    fs.renameSync(path.join(s.root, "aidd_docs/tasks/x"), path.join(s.root, "aidd_docs/done/x"));
    s.wrote("aidd_docs/done/x/plan.md");

    const answer = s.stop();

    assert.equal(answer, "");
  });

  test("a report whose name two removed reports shared is judged on all it holds", () => {
    const s = committedSession("aidd-refine", { files: { "docs/a/x-shadow-report.md": "# nope\n", "docs/b/x-shadow-report.md": "# nope\n" } });
    fs.rmSync(path.join(s.root, "docs/a"), { recursive: true });
    fs.rmSync(path.join(s.root, "docs/b"), { recursive: true });
    s.put("docs/c/x-shadow-report.md", "# nope\n");
    s.wrote("docs/c/x-shadow-report.md");

    const found = lines(s.stop());

    assert.ok(judged(found, "docs/c/x-shadow-report.md"), String(found));
  });

  test("in a plan folder, a finding the plan held stays unanswered when the turn edits the plan", () => {
    const s = committedSession("aidd-dev", { files: { [PLAN]: HELD_PLAN, [PHASE]: GOOD_PHASE } });
    s.put(PLAN, `${HELD_PLAN}\nOne more line.\n`);
    s.wrote(PLAN);

    const answer = s.stop();

    assert.equal(answer, "");
  });

  test("a committed report whose check reads its neighbour keeps its old findings unanswered when the turn edits it", () => {
    const report = "docs/x-shadow-report.md";
    const misquoted = "---\nsource: idea.md\nstatus: open\nopen: 1\n---\n\n# Shadow areas: idea.md\n\n## missing edge case\n\n- What happens when the day ends?\n  > The cart keeps items for a week.\n";
    const s = committedSession("aidd-refine", { files: { "docs/idea.md": "The cart keeps items for a day.\n", [report]: misquoted } });
    s.put(report, misquoted.replace("ends?", "ends, at midnight?"));
    s.wrote(report);

    const answer = s.stop();

    assert.equal(answer, "");
  });

  test("with no session start, the last commit is what the files held", () => {
    const s = committedSession("aidd-pm", { files: { [STORY]: OLD_STORY }, start: false });
    s.put(STORY, `${OLD_STORY}\nOne more line.\n`);
    s.wrote(STORY);

    const answer = s.stop();

    assert.equal(answer, "");
  });

  test("a session started before the first commit is judged on all its files hold, though a later commit holds them", () => {
    const s = session("aidd-dev", "claude", { [REVIEW]: RAW_REVIEW });
    s.start();
    s.wrote(REVIEW);
    fixtureGit(s.root, "add", "-A");
    fixtureGit(s.root, "commit", "--quiet", "-m", "review");

    const found = lines(s.stop());

    assert.ok(judged(found, REVIEW), String(found));
  });
});

test.describe("what a shell turn judges", () => {
  test("a turn with no shell call judges only the files it wrote", () => {
    const other = "aidd_docs/backlog/stories/t.md";
    const s = session("aidd-pm", "claude", { [other]: GOOD_STORY });
    s.start();
    s.putAfterStart(STORY, BROKEN_STORY);
    s.wrote(other);

    const answer = s.stop();

    assert.equal(answer, "");
  });

  test("a shell turn judges the in-scope files changed after the session start, never older ones", () => {
    const old = "aidd_docs/backlog/stories/old.md";
    const s = session("aidd-pm", "claude", { [old]: BROKEN_STORY });
    past(path.join(s.root, old), 3600);
    s.start();
    s.putAfterStart(STORY, BROKEN_STORY);
    s.shell();

    const found = lines(s.stop());

    assert.ok(judgedAlone(found, STORY), String(found));
  });

  test("a shadow report a shell command wrote anywhere in the project is judged", () => {
    const report = "docs/deep/x-shadow-report.md";
    const s = session("aidd-refine", "claude");
    s.start();
    s.putAfterStart(report, "# nope\n");
    s.shell("node write-report.cjs");

    const found = lines(s.stop());

    assert.ok(judged(found, report), String(found));
  });

  test("a GIT_DIR left in the hook's environment does not hide the project's changes", () => {
    const report = "docs/x-shadow-report.md";
    const s = session("aidd-refine", "claude", {}, { env: { GIT_DIR: path.join(os.tmpdir(), "no-such-git-dir") } });
    s.start();
    s.putAfterStart(report, "# nope\n");
    s.shell("node write-report.cjs");

    const found = lines(s.stop());

    assert.ok(judged(found, report), String(found));
  });

  test("a shell turn of a session that never started judges nothing it did not write", () => {
    const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY });
    s.shell();

    const answer = s.stop();

    assert.equal(answer, "");
  });

  test("a file changed before the previous turn's end is not told again", () => {
    const s = session("aidd-pm", "claude");
    s.start();
    afterClockTick();
    s.put(STORY, BROKEN_STORY);
    s.shell();
    s.stop();
    s.shell();

    const answer = s.stop();

    assert.equal(answer, "");
  });

  test("a compaction's second start keeps the reference: a shell write before it is still answered", () => {
    const s = session("aidd-pm", "claude");
    s.start();
    afterClockTick();
    s.put(STORY, BROKEN_STORY);
    s.shell();
    s.start();

    const found = lines(s.stop());

    assert.ok(judgedAlone(found, STORY), String(found));
  });

  test("a shell turn judges the files git is told not to look at", () => {
    const sparse = "aidd_docs/backlog/stories/sparse.md";
    const s = committedSession("aidd-pm", { files: { [STORY]: GOOD_STORY, [sparse]: GOOD_STORY } });
    fixtureGit(s.root, "update-index", "--assume-unchanged", "--", STORY);
    fixtureGit(s.root, "update-index", "--skip-worktree", "--", sparse);
    for (const rel of [STORY, sparse]) s.put(rel, BROKEN_STORY);
    s.shell("node rewrite-stories.cjs");

    const found = lines(s.stop());

    for (const rel of [STORY, sparse]) assert.ok(judged(found, rel), `${rel} in ${found}`);
  });

  test("a start commit git cannot reach leaves the turn judged on what git status sees", () => {
    const s = committedSession("aidd-dev");
    fs.writeFileSync(s.state(".head"), "0".repeat(40));
    s.put(REVIEW, RAW_REVIEW);
    s.shell("node write-review.cjs");

    const found = lines(s.stop());

    assert.ok(judged(found, REVIEW), String(found));
  });

  test("a stored start that is no commit id never reaches git as an option", () => {
    const plantedDir = tempDir("artifact-planted-");
    const s = committedSession("aidd-dev");
    fs.writeFileSync(s.state(".head"), `--output=${path.join(plantedDir, "written-by-git")}`);
    s.put(REVIEW, RAW_REVIEW);
    s.shell("node write-review.cjs");

    s.stop();

    assert.deepEqual(fs.readdirSync(plantedDir), []);
  });

  test("a link loop in scope does not cost the shell turn the files it changed", (t) => {
    const s = session("aidd-dev", "claude", { [PLAN]: "# Plan\n" });
    try {
      fs.symlinkSync("loop-b.md", path.join(s.root, "aidd_docs/loop-a.md"));
      fs.symlinkSync("loop-a.md", path.join(s.root, "aidd_docs/loop-b.md"));
    } catch {
      t.skip("symlinks cannot be created here");
      return;
    }
    s.start();
    s.putAfterStart(PHASE, "# nope\n");
    s.shell();

    const found = lines(s.stop());

    assert.ok(judged(found, PHASE), String(found));
  });
});

test.describe("commits the session did not make", () => {
  const own = `${REVIEW_TASK}/review.md`;
  const merged = "aidd_docs/tasks/pay/review.md";

  /** A committed session, and the git of its project. */
  function sessionWithGit() {
    const s = committedSession("aidd-dev");
    return { s, g: (...args) => fixtureGit(s.root, ...args) };
  }

  /** Commits the session's own broken report. */
  function commitOwn(s, g) {
    s.put(own, RAW_REVIEW);
    g("add", "-A");
    g("commit", "--quiet", "-m", "own review");
  }

  /** Puts on `origin/next` a broken report another session committed in its own worktree. */
  function mergeElsewhere(s, g) {
    const other = path.join(s.root, ".git", "other");
    g("worktree", "add", "--quiet", "--detach", other);
    const file = path.join(other, merged);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, RAW_REVIEW);
    fixtureGit(other, "add", "-A");
    fixtureGit(other, "commit", "--quiet", "-m", "merged by another session");
    fixtureGit(other, "update-ref", "refs/remotes/origin/next", "HEAD");
  }

  const MOVES = {
    "a fast-forward pull": (s, g) => {
      g("merge", "--quiet", "--ff-only", "origin/next");
      s.put(own, RAW_REVIEW);
    },
    "a checkout of the target branch": (s, g) => {
      g("checkout", "--quiet", "--detach", "origin/next");
      s.put(own, RAW_REVIEW);
    },
    "a merge of the target branch": (s, g) => {
      commitOwn(s, g);
      g("merge", "--quiet", "--no-edit", "origin/next");
    },
    "a rebase on the target branch": (s, g) => {
      commitOwn(s, g);
      g("rebase", "--quiet", "origin/next");
    },
    "a merge that adds its own report": (s, g) => {
      g("merge", "--quiet", "--no-ff", "--no-commit", "origin/next");
      commitOwn(s, g);
    },
    "a cherry-pick that only moves HEAD": (s, g) => {
      g("cherry-pick", "--ff", "origin/next");
      s.put(own, RAW_REVIEW);
    },
    "a pull that rebases": (s, g) => {
      commitOwn(s, g);
      g("pull", "--quiet", "--rebase", path.join(".git", "other"), "HEAD");
    },
  };

  for (const [move, apply] of Object.entries(MOVES)) {
    test(`after ${move}, its own report is judged and none the move brought in`, () => {
      const { s, g } = sessionWithGit();
      mergeElsewhere(s, g);

      apply(s, g);
      s.shell("git pull");
      const found = lines(s.stop());

      assert.ok(judged(found, own), String(found));
      assert.ok(!judged(found, merged), String(found));
    });
  }

  test("a report it committed on a branch it left is not judged when the target branch brings the same one", () => {
    const { s, g } = sessionWithGit();
    mergeElsewhere(s, g);
    s.put(merged, RAW_REVIEW);
    g("add", "-A");
    g("commit", "--quiet", "-m", "draft");

    g("checkout", "--quiet", "--detach", "origin/next");
    s.shell("git checkout");
    const found = lines(s.stop());

    assert.ok(!judged(found, merged), String(found));
  });

  test("its own commits stay judged once pushed", () => {
    const { s, g } = sessionWithGit();

    commitOwn(s, g);
    g("update-ref", "refs/remotes/origin/next", "HEAD");
    s.shell("git push");
    const found = lines(s.stop());

    assert.ok(judged(found, own), String(found));
  });
});

test.describe("a project that has lived: the team committed artifacts today's contracts refuse", () => {
  const OLD = {
    "aidd-context": "aidd_docs/rules/x/old.md",
    "aidd-dev": PLAN,
    "aidd-pm": STORY,
    "aidd-refine": "docs/old-shadow-report.md",
  };
  const PLUGINS = Object.keys(OLD);
  const FILES = { [OLD["aidd-context"]]: "# Old\n", [PLAN]: HELD_PLAN, [PHASE]: GOOD_PHASE, [STORY]: OLD_STORY, [OLD["aidd-refine"]]: "# nope\n" };

  /** One project, two commits that both hold the old artifacts, and one running session per plugin. */
  function livedIn() {
    const root = tempDir("artifact-lived-in-");
    const sessions = PLUGINS.map((plugin) => session(plugin, "claude", {}, { root }));
    const g = (...args) => fixtureGit(root, ...args);
    for (const text of ["", "\nA later edit.\n"]) {
      for (const [rel, content] of Object.entries(FILES)) sessions[0].put(rel, content + text);
      g("add", "-A");
      g("commit", "--quiet", "-m", "the team's work");
    }
    for (const s of sessions) s.start();
    afterClockTick();
    return { root, sessions, g };
  }
  const append = (root, text) => {
    for (const rel of Object.keys(FILES)) fs.appendFileSync(path.join(root, rel), text);
  };

  const MOVES = {
    "a reset to an older commit": ({ g }) => g("reset", "--quiet", "--hard", "HEAD~1"),
    "a stash and its return": ({ root, g }) => {
      append(root, "\n");
      g("stash", "--quiet");
      g("stash", "apply", "--quiet");
    },
    "a worktree added inside the project": ({ g }) => g("worktree", "add", "--quiet", "--detach", "wt", "HEAD~1"),
    "a tool that only renews the dates": ({ root }) => {
      for (const rel of Object.keys(FILES)) fs.utimesSync(path.join(root, rel), new Date(), new Date());
    },
    "a formatter that touches every artifact": ({ root }) => append(root, "\n"),
  };

  for (const [move, apply] of Object.entries(MOVES)) {
    test(`after ${move}, no plugin answers what the team left`, () => {
      const project = livedIn();

      apply(project);
      const answers = project.sessions.map((s) => {
        s.shell("node move.cjs");
        return lines(s.stop());
      });

      assert.deepEqual(answers, PLUGINS.map(() => null));
    });
  }

  test("each of these artifacts is answered when the session itself makes it", () => {
    for (const plugin of PLUGINS) {
      const s = session(plugin, "claude", FILES);
      s.start();
      s.wrote(OLD[plugin]);

      const found = lines(s.stop());

      assert.ok(judged(found, OLD[plugin]), `${plugin}: ${found}`);
    }
  });
});

test.describe("where the project is", () => {
  test("a Stop from a folder below the repository root judges the shell-written files under it", () => {
    const s = session("aidd-pm", "claude");
    const cwd = path.join(s.root, "packages/app");
    s.start();
    s.putAfterStart(`packages/app/${STORY}`, BROKEN_STORY);
    s.shell("node write.cjs");

    const found = lines(s.stop({ cwd }));

    assert.ok(judgedAlone(found, STORY), String(found));
  });

  test("a write the host reports from inside a task folder is judged in its project", () => {
    const s = session("aidd-dev", "claude", { [REVIEW]: RAW_REVIEW });
    s.start();
    s.wrote(REVIEW, { cwd: path.join(s.root, REVIEW_TASK) });

    const found = lines(s.stop());

    assert.ok(judged(found, REVIEW), String(found));
  });

  test("a Stop from inside a task folder judges the reports the turn wrote, by write or by shell", () => {
    const s = session("aidd-dev", "claude", { [REVIEW]: RAW_REVIEW });
    s.start();
    s.wrote(REVIEW);
    s.putAfterStart(OTHER_REVIEW, RAW_REVIEW);
    s.shell("node write.cjs");

    const found = lines(s.stop({ cwd: path.join(s.root, REVIEW_TASK) }));

    for (const rel of [REVIEW, OTHER_REVIEW]) assert.ok(judged(found, rel), `${rel} in ${found}`);
  });

  test("a plan checked from inside its task folder finds its modules in the project", () => {
    const phase = GOOD_PHASE.replace("src/ ✅", "src/ ✏️");
    const s = session("aidd-dev", "claude", { "src/a.js": "", [PLAN]: GOOD_PLAN, [PHASE]: phase });
    const cwd = path.join(s.root, path.dirname(PHASE));
    s.start();
    s.wrote(PHASE);
    const known = run("aidd-dev", "claude", "check", stopPayload("claude", cwd), { tmp: s.tmp, cwd });
    s.put(PHASE, phase.replace("src/ ✏️", "ghost/ ✏️"));
    s.wrote(PHASE);
    const unknown = run("aidd-dev", "claude", "check", stopPayload("claude", cwd), { tmp: s.tmp, cwd });

    assert.equal(lines(known.stdout), null);
    assert.ok(judgedAlone(lines(unknown.stdout), PHASE), unknown.stdout);
  });

  test("a missing module the committed plan already named stays unanswered from a folder holding one of its name", () => {
    const phase = GOOD_PHASE.replace("src/ ✅", "ghost/ ✏️");
    const s = committedSession("aidd-dev", { files: { [PLAN]: GOOD_PLAN, [PHASE]: phase, [`${path.posix.dirname(PHASE)}/ghost/a.md`]: "" } });
    const cwd = path.join(s.root, path.dirname(PHASE));
    s.put(PHASE, `${phase}\n`);
    s.wrote(PHASE);

    const { stdout } = run("aidd-dev", "claude", "check", stopPayload("claude", cwd), { tmp: s.tmp, cwd });

    assert.equal(lines(stdout), null);
  });
});

/**
 * The Stop of session `s` run in this process, so `spies` can count fs calls: each key names an fs function, each
 * value is called with that call's first argument before it runs.
 */
function stopInProcess(plugin, s, spies = {}) {
  const dir = hookFor(plugin, "claude");
  // a fresh load, as a new hook process gets: the run's git budget starts at its own first git call
  for (const key of Object.keys(require.cache)) if (key.startsWith(dir + path.sep)) delete require.cache[key];
  const { atStop } = require(path.join(dir, "artifacts.cjs"));
  const originals = Object.fromEntries(Object.keys(spies).map((name) => [name, fs[name]]));
  // os.tmpdir() reads TMPDIR on POSIX, TEMP/TMP on Windows
  const TEMP_VARS = ["TMPDIR", "TEMP", "TMP"];
  const before = TEMP_VARS.map((name) => process.env[name]);
  for (const [name, spy] of Object.entries(spies)) {
    fs[name] = (...args) => {
      spy(args[0]);
      return originals[name](...args);
    };
  }
  for (const name of TEMP_VARS) process.env[name] = s.tmp;
  try {
    return atStop({ sessionId: stopPayload("claude", s.root).session_id, cwd: s.root, stopActive: false });
  } finally {
    Object.assign(fs, originals);
    TEMP_VARS.forEach((name, i) => {
      if (before[i] === undefined) delete process.env[name];
      else process.env[name] = before[i];
    });
  }
}

/** The `<file>:<line>` of each finding of an in-process Stop answer, after its fix hint; null if none. */
function findingsOf(answer) {
  if (answer.length === 0) return null;
  const [hint, ...found] = answer;
  assert.equal(hint.case, "fix");
  return found.map(({ values }) => `${values.file}:${values.line}`);
}

/** Spies counting the fs calls of `names` on `dir` or a path below it. */
function callsBelow(dir, names) {
  const counter = { count: 0, spies: {} };
  for (const name of names) {
    counter.spies[name] = (target) => {
      if (typeof target === "string" && (target === dir || target.startsWith(dir + path.sep))) counter.count += 1;
    };
  }
  return counter;
}

test.describe("what the scan costs", () => {
  test("a shell turn reads no file of a large tree no contract claims", () => {
    const s = session("aidd-refine", "claude");
    for (let i = 0; i < 2000; i++) s.put(`vendor/p${i % 100}/f${i}.md`, "x");
    s.start();
    s.shell("ls");
    const reads = callsBelow(path.join(s.root, "vendor"), ["readdirSync", "opendirSync", "statSync", "lstatSync"]);

    const answer = stopInProcess("aidd-refine", s, reads.spies);

    assert.deepEqual(answer, []);
    assert.equal(reads.count, 0, `${reads.count} reads below vendor/`);
  });

  test("outside a git repository a shell turn judges only the marked files and reads no folder", () => {
    const marked = "aidd_docs/x/a-shadow-report.md";
    const unmarked = "docs/b-shadow-report.md";
    const s = session("aidd-refine", "claude", { [marked]: "# nope\n", [unmarked]: "# nope\n" }, { git: false });
    assert.notEqual(spawnSync("git", ["rev-parse", "--git-dir"], { cwd: s.root, env: ENV }).status, 0, "the project is outside git");
    s.start();
    for (const rel of [marked, unmarked]) past(path.join(s.root, rel), -60);
    s.wrote(marked);
    s.shell("node write-report.cjs");
    const folders = callsBelow(s.root, ["readdirSync"]);

    const found = findingsOf(stopInProcess("aidd-refine", s, folders.spies));

    assert.ok(judgedAlone(found, marked), String(found));
    assert.equal(folders.count, 0, `${folders.count} folders read`);
  });

  test("a git that hangs is given up on: the marked files are still judged, in time", { skip: process.platform === "win32" }, () => {
    const marked = "aidd_docs/x/a-shadow-report.md";
    const unmarked = "docs/b-shadow-report.md";
    const bin = tempDir("artifact-slow-git-");
    fs.writeFileSync(path.join(bin, "git"), "#!/bin/sh\nexec sleep 10\n", { mode: 0o755 });
    const s = session("aidd-refine", "claude", { [marked]: "# nope\n", [unmarked]: "# nope\n" }, { env: { PATH: `${bin}${path.delimiter}${process.env.PATH}` } });
    s.start();
    for (const rel of [marked, unmarked]) past(path.join(s.root, rel), -60);
    s.wrote(marked);
    s.shell("node write-report.cjs");
    const began = Date.now();

    const found = lines(s.stop());

    assert.ok(Date.now() - began < 8000, `the Stop took ${Date.now() - began} ms`);
    assert.ok(judgedAlone(found, marked), String(found));
  });

  test("an old file whose committed version git has no time to read is not answered", { skip: process.platform === "win32" }, () => {
    const real = spawnSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();
    const bin = tempDir("artifact-slow-read-");
    fs.writeFileSync(path.join(bin, "git"), `#!/bin/sh\ncase "$*" in *ls-tree*) exec sleep 10 ;; esac\nexec "${real}" "$@"\n`, { mode: 0o755 });
    const s = committedSession("aidd-dev", { files: { [PLAN]: HELD_PLAN, [PHASE]: GOOD_PHASE }, env: { PATH: `${bin}${path.delimiter}${process.env.PATH}` } });
    s.put(PLAN, `${HELD_PLAN}\n`);
    s.wrote(PLAN);

    const answer = s.stop();

    assert.equal(answer, "");
  });

  test("a shell turn in a project holding none of the plugin's scope roots runs no git", { skip: process.platform === "win32" }, () => {
    const git = loggingGit();
    const s = session("aidd-pm", "claude", { "src/a.md": "x" }, { env: git.env });
    s.start();
    s.shell("ls");

    s.stop();

    assert.deepEqual(git.calls(), []);
  });

  test("a shell turn asks git only about the plugin's scope roots the project holds", { skip: process.platform === "win32" }, () => {
    const git = loggingGit();
    const s = committedSession("aidd-pm", { files: { "aidd_docs/backlog/stories/t.md": GOOD_STORY }, env: git.env });
    s.put(STORY, BROKEN_STORY);
    fixtureGit(s.root, "add", "-A");
    fixtureGit(s.root, "commit", "--quiet", "-m", "story");
    s.shell("node write.cjs && git commit -am story");

    s.stop();

    const scans = git.calls().filter((call) => / (status|ls-files|rev-list|log) /u.test(call));
    assert.ok(scans.some((call) => call.includes("--name-only")), "the committed changes are asked for");
    for (const call of scans) assert.ok(call.endsWith(" -- aidd_docs/backlog/stories"), call);
  });

  test("a shell turn reads each in-scope file once, however deep, though two contracts share the scope", () => {
    const s = session("aidd-dev", "claude");
    const files = 200;
    for (let i = 0; i < files; i++) s.put(`aidd_docs/tasks/a/b/c${i % 10}/f${i}.md`, "x");
    s.start();
    s.shell();
    const stats = callsBelow(s.root, ["statSync"]);

    const answer = stopInProcess("aidd-dev", s, stats.spies);

    assert.deepEqual(answer, []);
    assert.ok(stats.count >= files, `the scan ran: ${stats.count} stats`);
    // scope globs re-check folders, never files: a per-file re-read would double the count
    assert.ok(stats.count < 2 * files, `${stats.count} stats for ${files} files`);
  });
});

const MEMORY_FILES = ["project-brief.md", "architecture.md", "coding-assertions.md", "testing.md", "vcs.md", "ecosystem.md"];
/** An aidd-context project: a clean memory bank, then `extra` over it. */
const contextFiles = (extra = {}) => ({ ...Object.fromEntries(MEMORY_FILES.map((name) => [`aidd_docs/memory/${name}`, "# T\n\nShort.\n"])), ...extra });
const SKILL = ".claude/skills/s/SKILL.md";
const heredoc = (rel) => `mkdir -p ${path.posix.dirname(rel)} && cat > ${rel} <<'EOF'\n# nope\nEOF`;

test.describe("files a command names", () => {
  test("a shell turn naming none of them never judges skills, agents or commands, which an install writes", () => {
    const files = { [SKILL]: "# nope\n", ".claude/agents/a.md": "# nope\n", ".claude/commands/c.md": "# nope\n" };
    const s = session("aidd-context", "claude", contextFiles(files));
    s.start();
    for (const rel of Object.keys(files)) past(path.join(s.root, rel), -60);
    s.shell();

    const answer = s.stop();

    assert.equal(answer, "");
  });

  for (const host of HOSTS) {
    test(`${host}: a skill, an agent and a command a shell command names and wrote are answered`, () => {
      const files = { [SKILL]: "# nope\n", ".claude/agents/a.md": "# nope\n", ".claude/commands/c.md": "# nope\n" };
      const s = session("aidd-context", host, contextFiles(files));
      s.start();
      for (const rel of Object.keys(files)) past(path.join(s.root, rel), -60);
      s.shell(Object.keys(files).map(heredoc).join(" && "));

      const found = lines(s.stop());

      for (const rel of Object.keys(files)) assert.ok(judged(found, rel), `${rel} in ${found}`);
    });
  }

  test("a skill a command names with Windows separators is answered", () => {
    const s = session("aidd-context", "claude", contextFiles());
    s.start();
    s.putAfterStart(SKILL, "# nope\n");
    s.shell(`Set-Content ${SKILL.replaceAll("/", "\\")} '# nope'`);

    const found = lines(s.stop());

    assert.ok(judged(found, SKILL), String(found));
  });

  test("a skill a command names by its absolute path is answered", () => {
    const s = session("aidd-context", "claude", contextFiles());
    s.start();
    s.putAfterStart(SKILL, "# nope\n");
    s.shell(`Set-Content ${path.join(s.root, SKILL)} '# nope'`);

    const found = lines(s.stop());

    assert.ok(judged(found, SKILL), String(found));
  });

  test("a command naming a skill is kept when another call of the turn names none", () => {
    const s = session("aidd-context", "claude", contextFiles());
    s.start();
    s.putAfterStart(SKILL, "# nope\n");
    s.shell(heredoc(SKILL));
    s.shell("echo done");

    const found = lines(s.stop());

    assert.ok(judged(found, SKILL), String(found));
  });
});

/** One hook run that does not block the test: parallel tool calls run their hooks at once. */
function runAsync(plugin, goal, payload, tmp) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(hookFor(plugin, "claude"), "artifacts.cjs"), goal], { cwd: os.tmpdir(), env: { ...ENV, TMPDIR: tmp, TEMP: tmp, TMP: tmp } });
    child.on("close", resolve);
    child.stdin.end(JSON.stringify(payload));
  });
}

test.describe("state folder and marks", () => {
  test("a system temp folder no state folder can be made in leaves every goal silent", () => {
    const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY });
    const blocked = path.join(tempDir("artifact-blocked-"), "file");
    fs.writeFileSync(blocked, "");
    const goals = [["start", startPayload("claude", s.root)], ["mark", writePayload("claude", s.root, STORY)], ["check", stopPayload("claude", s.root)]];

    const results = goals.map(([goal, payload]) => run("aidd-pm", "claude", goal, payload, { tmp: blocked }));

    for (const result of results) assert.deepEqual(result, { status: 0, stdout: "", stderr: "" });
  });

  const LAYOUTS = {
    flat: (base, plugin) => path.join(base, ".claude/hooks", plugin),
    "plugin install": (base, plugin) => path.join(base, ".claude/plugins/cache/aidd", plugin, "1.0.0/hooks"),
  };
  for (const [layout, place] of Object.entries(LAYOUTS)) {
    test(`${layout}: two plugins marking the same file each keep their own marks`, () => {
      const base = tempDir("artifact-install-");
      const pm = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY }, { dir: install("aidd-pm", "claude", place(base, "aidd-pm")) });
      const dev = session("aidd-dev", "claude", {}, { dir: install("aidd-dev", "claude", place(base, "aidd-dev")), root: pm.root, tmp: pm.tmp, git: false });
      for (const s of [pm, dev]) s.start();
      for (const s of [pm, dev]) s.wrote(STORY);
      dev.stop();

      const found = lines(pm.stop());

      assert.ok(judgedAlone(found, STORY), String(found));
    });
  }

  test("marks written by parallel tool calls are all judged", async () => {
    const names = Array.from({ length: 4 }, (_, i) => `aidd_docs/backlog/stories/p${i}.md`);
    const s = session("aidd-pm", "claude", Object.fromEntries(names.map((rel) => [rel, BROKEN_STORY])));
    s.start();
    await Promise.all(names.map((rel) => runAsync("aidd-pm", "mark", writePayload("claude", s.root, rel), s.tmp)));

    const found = lines(s.stop());

    for (const rel of names) assert.ok(judged(found, rel), rel);
  });

  test("a mark that is not JSON is removed, and the turn's other marks are still judged", () => {
    const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY });
    s.start();
    const corrupt = path.join(path.dirname(s.state(".ref")), `${SESSION}.0-corrupt.mark`);
    fs.writeFileSync(corrupt, "not json");
    s.wrote(STORY);

    const found = lines(s.stop());

    assert.ok(judged(found, STORY), String(found));
    assert.equal(fs.existsSync(corrupt), false);
  });

  test("a turn end removes the state a session left more than a day ago", () => {
    const s = session("aidd-pm", "claude", { [STORY]: GOOD_STORY });
    s.start();
    const stale = path.join(path.dirname(s.state(".ref")), "11111111-1111-4111-8111-111111111111.ref");
    fs.writeFileSync(stale, "0");
    past(stale, 25 * 60 * 60);
    s.wrote(STORY);

    s.stop();

    assert.equal(fs.existsSync(stale), false);
  });

  test("a turn end with no write creates no state folder", () => {
    const s = session("aidd-pm", "claude");

    s.stop();

    assert.deepEqual(fs.readdirSync(s.tmp), []);
  });
});

test.describe("a contract that cannot judge", () => {
  test("a custom check that throws on a file names the file, the contract and the message", () => {
    const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY });
    const throwing = (engine) => `${engine}\nmodule.exports.check = () => {\n  throw new Error("boom");\n};\n`;

    const found = withPatchedInstall("aidd-pm", "lib/contracts/lib/engine.cjs", throwing, () => {
      s.start();
      s.wrote(STORY);
      return lines(s.stop());
    });

    assert.deepEqual(found, [`${STORY}: 02-user-stories: boom`]);
  });

  test("a copied contract made invalid is one line naming it", () => {
    const s = session("aidd-pm", "claude", { [STORY]: GOOD_STORY });
    const invalid = (contract) => contract.replace('"unit": "file"', '"unit": "nope"');

    const found = withPatchedInstall("aidd-pm", "lib/contracts/02-user-stories/scripts/contract.json", invalid, () => {
      s.start();
      s.wrote(STORY);
      return lines(s.stop());
    });

    assert.equal(found?.length, 1, String(found));
    assert.match(found[0], /^02-user-stories: .*unit must be folder or file/u);
  });
});

const RUN = "aidd_docs/tasks/2026_12/2026_12_01_x/flow.json";
const FLOW_SCRIPT = path.join(REPO, "plugins/aidd-orchestrator/skills/01-sdlc/scripts/flow-state.cjs");
const runRecord = (extra) => `${JSON.stringify({ flow: "01-sdlc", mode: "auto", at: "deliver", route: [{ phase: "frame", outcome: "ready" }], ...extra }, null, 2)}\n`;

/** A session whose turn wrote `record` as the run of its task folder, through a shell command, as the runtime does. */
function runSession(record, rel = RUN) {
  const s = session("aidd-orchestrator", "claude", { [rel]: record });
  s.start();
  past(path.join(s.root, rel), -60);
  s.shell(`node "${FLOW_SCRIPT}" "${path.dirname(path.join(s.root, rel))}" route ready`);
  return s;
}

test.describe("a flow's run open when the turn ends", () => {
  test("a turn paused on a running subagent is not asked to end its phase, the turn after it is", () => {
    const s = runSession(runRecord());

    assert.equal(s.stop({ running: ["a0000000000000001"] }), "");
    assert.match(lines(s.stop()).join("\n"), /RUN-01 .*deliver/u);
  });

  test("a turn that ends with its run between two phases is answered with the phase it holds", () => {
    const found = lines(runSession(runRecord()).stop());
    assert.equal(found.length, 1);
    assert.match(found[0], new RegExp(`^${RUN}:\\d+ RUN-01 .*deliver`, "u"));
    assert.doesNotMatch(found[0], /\bstop\b|\bwait\b/u, "an open run is sent back to its phase, never offered a way out of it");
  });

  test("the run the runtime itself leaves after start and route is answered", () => {
    const s = session("aidd-orchestrator", "claude");
    const task = path.join(s.root, path.dirname(RUN));
    fs.mkdirSync(task, { recursive: true });
    s.start();
    const flow = (...args) => assert.equal(spawnSync(process.execPath, [FLOW_SCRIPT, task, ...args], { encoding: "utf8", env: ENV }).status, 0);
    flow("start", "--auto");
    past(path.join(task, "flow.json"), -60);
    s.shell(`node "${FLOW_SCRIPT}" "${task}" start --auto`);
    assert.match(lines(s.stop()).join("\n"), /RUN-01 .*frame/u);
  });

  for (const [name, extra] of [["done", { at: "done", ended: true }], ["a stop end", { at: "stopped", ended: true }], ["a held wait", { waiting: "Approve the plan" }]]) {
    test(`a run at ${name} ends the turn silently`, () => {
      assert.equal(runSession(runRecord(extra)).stop(), "");
    });
  }

  test("a run the turn did not touch never answers, however open", () => {
    const s = session("aidd-orchestrator", "claude", { [RUN]: runRecord(), "aidd_docs/backlog/other.md": "x\n" });
    past(path.join(s.root, RUN), 3600);
    s.start();
    past(path.join(s.root, "aidd_docs/backlog/other.md"), -60);
    s.shell("node other.cjs");
    assert.equal(s.stop(), "");
  });

  test("a run already open at the same phase when the session started is still answered once the turn routes it", () => {
    const s = session("aidd-orchestrator", "claude", { [RUN]: runRecord({ at: "publish" }) });
    fixtureGit(s.root, "add", "-A");
    fixtureGit(s.root, "commit", "--quiet", "-m", "base");
    s.start();
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    s.put(RUN, runRecord({ at: "publish", route: [{ phase: "frame", outcome: "ready" }, { phase: "review", outcome: "cleared" }] }));
    s.shell("node flow-state.cjs . route cleared");
    assert.match(lines(s.stop())?.join("\n") ?? "", /RUN-01 .*publish/u);
  });

  test("several flows' runs open in one turn are each answered, in one answer", () => {
    const other = "aidd_docs/tasks/2026_12/2026_12_02_y/flow.json";
    const s = runSession(runRecord());
    s.put(other, runRecord({ at: "assert" }));
    past(path.join(s.root, other), -60);
    assert.equal(lines(s.stop()).length, 2);
  });
});
