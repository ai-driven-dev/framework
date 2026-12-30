const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { readHookOutput } = require("../lib/hook-output.cjs");
const { captured } = require("../lib/captured-payload.cjs");
const { fillReview } = require("./check/helpers.js");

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

/** A PostToolUse writing `rel` (project-relative), in the host's own shape. */
function writePayload(host, root, rel) {
  if (BRIDGED.has(host)) return { hook_event_name: "PostToolUse", session_id: SESSION, cwd: root, tool_name: "write", tool_input: { filePath: path.join(root, rel), content: "x" } };
  const payload = captured(FILES[host].post, 0, root);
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

/** A session in a fresh project, a git repository unless `git` is false: `files` written over it; each step is one hook run. */
function session(plugin, host, files = {}, { env = {}, git = true } = {}) {
  const root = tempDir("artifact-project-");
  const tmp = tempDir("artifact-state-");
  if (git) fixtureGit(root, "init", "--quiet");
  const put = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  };
  for (const [rel, text] of Object.entries(files)) put(rel, text);
  const step = (goal, payload) => {
    const result = run(plugin, host, goal, payload, { tmp, env });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  return {
    root,
    tmp,
    put,
    start: () => step("start", startPayload(host, root)),
    wrote: (rel) => step("mark", writePayload(host, root, rel)),
    shell: (command) => step("mark", shellPayload(host, root, command)),
    stop: (options) => step("check", stopPayload(host, root, options)),
    raw: (goal, payload) => run(plugin, host, goal, payload, { tmp }),
  };
}

const TEMPLATE_LINE = /^\S+ template: /u;

/** The finding lines a Stop answered after its fix hint, whatever the host; null if none. */
function lines(stdout) {
  const { answer: text } = readHookOutput(stdout);
  if (text === "") return null;
  const answer = JSON.parse(text);
  assert.equal(text.split("\n").length, 1, "one answer per turn");
  const [hint, ...found] = (answer.reason ?? answer.followup_message).split("\n");
  assert.match(hint, /^These files break their AIDD contract\. /u, "the answer opens with the fix hint");
  assert.match(hint, /repeat\w* .*question/u, "a question asked before the fix stays the turn's last message");
  return found.filter((line) => !TEMPLATE_LINE.test(line));
}

/** The `<file> template: <absolute path>` lines of a Stop answer; empty if none. */
function templateLines(stdout) {
  const { answer: text } = readHookOutput(stdout);
  const answer = JSON.parse(text);
  return (answer.reason ?? answer.followup_message).split("\n").filter((line) => TEMPLATE_LINE.test(line));
}

const PHASE = "aidd_docs/tasks/x/phase-1.md";
const STORY = "aidd_docs/backlog/stories/s.md";
const BROKEN_STORY = "# Story\n";
const GOOD_STORY = "---\ntype: story\nstatus: proposed\n---\n\n# Story: Pay\n\n**As** a buyer\n**I want** to pay\n**So that** I own it\n\n## Acceptance\n\n- the order is paid\n";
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
const PLAN = "aidd_docs/tasks/x/plan.md";
const SKIPPED_TEMPLATE = "plugins/aidd-dev/skills/01-plan/assets/plan-template.md";
const past = (file, seconds) => fs.utimesSync(file, new Date(Date.now() - seconds * 1000), new Date(Date.now() - seconds * 1000));

// ---- every host: the write, then the turn end ----

for (const host of HOSTS) {
  test(`${host}: a broken phase is answered once at the turn end as file:line rule fix`, () => {
    const s = session("aidd-dev", host, { [PLAN]: "# Plan\n", [PHASE]: "# nope\n" });
    assert.equal(s.start(), "");
    assert.equal(s.wrote(PHASE), "");
    const found = lines(s.stop());
    assert.ok(found.length > 0);
    for (const line of found) assert.match(line, /^aidd_docs\/tasks\/x\/phase-1\.md:\d+ (PLAN|IMPLEMENT)-\d\d \S/u);
    assert.ok(found.some((line) => line.includes("PLAN-02")));
    assert.equal(s.stop(), "", "the mark is consumed");
  });

  test(`${host}: a continuation turn end is silent and consumes the mark`, () => {
    const s = session("aidd-pm", host, { [STORY]: BROKEN_STORY });
    s.start();
    s.wrote(STORY);
    assert.equal(s.stop({ active: true }), "");
    assert.equal(s.stop(), "");
  });
}

for (const host of ["codex", "cursor", "opencode"]) {
  test(`${host}: a shell-written broken story is answered`, () => {
    const s = session("aidd-pm", host, { [STORY]: BROKEN_STORY });
    s.start();
    past(path.join(s.root, STORY), -60);
    s.shell();
    assert.ok(lines(s.stop()).every((line) => line.startsWith(`${STORY}:`)));
  });
}

// ---- silent rows ----

test("silent: a conforming story, a file no contract claims, a phase with no plan.md above it, a Stop with no write", () => {
  const s = session("aidd-pm", "claude", { [STORY]: GOOD_STORY, "src/a.md": "# x\n" });
  s.start();
  s.wrote(STORY);
  s.wrote("src/a.md");
  assert.equal(s.stop(), "");
  const d = session("aidd-dev", "claude", { [PHASE]: "# nope\n", "aidd_docs/other/x.md": "# nope\n" });
  d.start();
  d.wrote(PHASE);
  d.wrote("aidd_docs/other/x.md");
  assert.equal(d.stop(), "");
  assert.equal(d.stop(), "");
});

test("a finding on a plan.md the turn did not write is dropped", () => {
  const files = { [PLAN]: GOOD_PLAN.replace("## Impact", "## Impakt"), [PHASE]: GOOD_PHASE };
  const written = session("aidd-dev", "claude", files);
  written.start();
  written.wrote(PLAN);
  assert.ok(lines(written.stop()).some((line) => line.startsWith(`${PLAN}:`)), "the plan is broken");
  const s = session("aidd-dev", "claude", files);
  s.start();
  s.wrote(PHASE);
  assert.equal(s.stop(), "");
});

test("a broken file in scope that no PostToolUse named is not reported", () => {
  const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY, "aidd_docs/backlog/stories/t.md": GOOD_STORY });
  s.start();
  s.wrote("aidd_docs/backlog/stories/t.md");
  assert.equal(s.stop(), "");
});

test("a raw template inside a plugin's assets and a generated contract copy are never judged", () => {
  const s = session("aidd-dev", "claude", {
    [SKIPPED_TEMPLATE]: fs.readFileSync(path.join(REPO, SKIPPED_TEMPLATE)),
    "plugins/aidd-dev/hooks/lib/contracts/01-plan/assets/phase-template.md": "# nope\n",
  });
  s.start();
  s.wrote(SKIPPED_TEMPLATE);
  s.wrote("plugins/aidd-dev/hooks/lib/contracts/01-plan/assets/phase-template.md");
  assert.equal(s.stop(), "");
});

test("a Stop with no PostToolUse, garbage stdin, an unknown event and an unwritable TMPDIR are silent and exit 0", () => {
  const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY });
  s.start();
  assert.equal(s.stop(), "");
  for (const goal of ["start", "mark", "check"]) for (const payload of ["not json", "{}", { hook_event_name: "Nope" }]) assert.deepEqual(s.raw(goal, payload), { status: 0, stdout: "", stderr: "" });
  const blocked = path.join(tempDir("artifact-blocked-"), "file");
  fs.writeFileSync(blocked, "");
  for (const [goal, payload] of [["start", startPayload("claude", s.root)], ["mark", writePayload("claude", s.root, STORY)], ["check", stopPayload("claude", s.root)]]) {
    const result = run("aidd-pm", "claude", goal, payload, { tmp: blocked });
    assert.deepEqual(result, { status: 0, stdout: "", stderr: "" });
  }
});

// ---- a turn answers what the session broke, never what the files held when it started ----

const OLD_STORY = GOOD_STORY.replace("status: proposed", "status: weird");
const STATUS_LINE = /^aidd_docs\/backlog\/stories\/s\.md:3 STORY-01 front matter "status"/u;

/** A session over `files`, committed before it starts: what they already break is the team's. */
function committedFiles(plugin, files, { start = true } = {}) {
  const s = session(plugin, "claude", files);
  fixtureGit(s.root, "add", "-A");
  fixtureGit(s.root, "commit", "--quiet", "-m", "base");
  if (start) s.start();
  return s;
}

test("a committed file the turn edits is answered only for what the turn broke in it", () => {
  const s = committedFiles("aidd-pm", { [STORY]: OLD_STORY });
  s.put(STORY, `${OLD_STORY}\nOne more line.\n`);
  s.wrote(STORY);
  assert.equal(s.stop(), "", "the old status is not the turn's");
  s.put(STORY, OLD_STORY.replace("## Acceptance", "## Acceptanze"));
  s.wrote(STORY);
  const found = lines(s.stop());
  assert.equal(found?.length, 2, String(found));
  assert.ok(found.every((line) => !STATUS_LINE.test(line)), String(found));
});

test("a committed file the turn breaks, then commits, is answered against the commit the session started on", () => {
  const s = committedFiles("aidd-pm", { [STORY]: GOOD_STORY });
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  s.put(STORY, OLD_STORY);
  fixtureGit(s.root, "add", "-A");
  fixtureGit(s.root, "commit", "--quiet", "-m", "turn");
  s.shell("git commit -am turn");
  assert.ok(lines(s.stop())?.some((line) => STATUS_LINE.test(line)));
});

test("a committed report the turn moves keeps its old findings unanswered, git mv or not", () => {
  const s = committedFiles("aidd-refine", { "docs/a/x-shadow-report.md": "# nope\n", "docs/a/y-shadow-report.md": "# nope\n" });
  fs.mkdirSync(path.join(s.root, "docs/b"));
  fs.renameSync(path.join(s.root, "docs/a/x-shadow-report.md"), path.join(s.root, "docs/b/x-shadow-report.md"));
  fixtureGit(s.root, "mv", "docs/a/y-shadow-report.md", "docs/b/y-shadow-report.md");
  s.wrote("docs/b/x-shadow-report.md");
  s.wrote("docs/b/y-shadow-report.md");
  assert.equal(s.stop(), "");
});

test("in a plan folder, a finding the plan held is not answered when the turn edits it, a phase the turn breaks is", () => {
  const s = committedFiles("aidd-dev", { [PLAN]: GOOD_PLAN.replace("## Impact", "## Impakt"), [PHASE]: GOOD_PHASE });
  s.put(PLAN, `${GOOD_PLAN.replace("## Impact", "## Impakt")}\nOne more line.\n`);
  s.wrote(PLAN);
  assert.equal(s.stop(), "");
  s.put(PHASE, "# nope\n");
  s.wrote(PHASE);
  const found = lines(s.stop());
  assert.ok(found?.length > 0 && found.every((line) => line.startsWith(`${PHASE}:`)), String(found));
});

test("a committed report whose check reads its neighbour keeps its old findings unanswered when the turn edits it", () => {
  const report = "docs/x-shadow-report.md";
  const misquoted = "---\nsource: idea.md\nstatus: open\nopen: 1\n---\n\n# Shadow areas: idea.md\n\n## missing edge case\n\n- What happens when the day ends?\n  > The cart keeps items for a week.\n";
  const s = committedFiles("aidd-refine", { "docs/idea.md": "The cart keeps items for a day.\n", [report]: misquoted });
  s.put(report, misquoted.replace("ends?", "ends, at midnight?"));
  s.wrote(report);
  assert.equal(s.stop(), "");
});

test("with no session start, the last commit is what the files held", () => {
  const s = committedFiles("aidd-pm", { [STORY]: OLD_STORY }, { start: false });
  s.put(STORY, `${OLD_STORY}\nOne more line.\n`);
  s.wrote(STORY);
  assert.equal(s.stop(), "");
});

// ---- shell writes: what git sees changed since the reference ----

test("a shell turn answers the in-scope files modified after the session start, never older ones", () => {
  const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY, "aidd_docs/backlog/stories/old.md": BROKEN_STORY });
  past(path.join(s.root, "aidd_docs/backlog/stories/old.md"), 3600);
  s.start();
  past(path.join(s.root, STORY), -60);
  s.shell();
  const found = lines(s.stop());
  assert.ok(found.every((line) => line.startsWith(`${STORY}:`)));
});

test("a file written, then touched by the same turn's shell, is reported once", () => {
  const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY });
  s.start();
  s.wrote(STORY);
  past(path.join(s.root, STORY), -60);
  s.shell();
  const found = lines(s.stop());
  assert.equal(new Set(found).size, found.length);
});

/**
 * The Stop of session `s` run in this process, so `spies` can count fs calls: each key names an
 * fs function, each value is called with that call's first argument before it runs.
 */
function stopInProcess(plugin, s, spies = {}, cwd = s.root) {
  const { atStop } = require(path.join(hookFor(plugin, "claude"), "artifacts.cjs"));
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
    return atStop({ sessionId: stopPayload("claude", s.root).session_id, cwd, stopActive: false });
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

/** Spies counting every fs call that reads a path below `dir`. */
function readsBelow(dir) {
  const counter = { count: 0, spies: {} };
  for (const name of ["readdirSync", "opendirSync", "statSync", "lstatSync"]) {
    counter.spies[name] = (target) => {
      if (typeof target === "string" && (target === dir || target.startsWith(dir + path.sep))) counter.count += 1;
    };
  }
  return counter;
}

test("a shell turn in a git repository with a large untracked tree and no aidd_docs reads none of it", () => {
  const s = session("aidd-refine", "claude");
  const vendor = path.join(s.root, "vendor");
  for (let i = 0; i < 2000; i++) s.put(`vendor/p${i % 100}/f${i}.md`, "x");
  s.start();
  s.shell("ls");
  const reads = readsBelow(vendor);
  assert.deepEqual(stopInProcess("aidd-refine", s, reads.spies), []);
  assert.equal(reads.count, 0, `${reads.count} reads below vendor/`);
});

test("a shadow report a shell command wrote anywhere in the project is judged", () => {
  const report = "docs/deep/x-shadow-report.md";
  const s = session("aidd-refine", "claude");
  s.start();
  s.put(report, "# nope\n");
  past(path.join(s.root, report), -60);
  s.shell("node write-report.cjs");
  assert.ok(lines(s.stop())?.some((line) => line.startsWith(`${report}:`)));
});

test("a file another writer changed in scope, unmarked, is judged after a shell turn", () => {
  const s = session("aidd-pm", "claude", { "aidd_docs/backlog/stories/t.md": GOOD_STORY });
  s.start();
  s.wrote("aidd_docs/backlog/stories/t.md");
  // a subagent writes straight to disk: no PostToolUse of this session names the file
  s.put(STORY, BROKEN_STORY);
  past(path.join(s.root, STORY), -60);
  s.shell("echo done");
  assert.ok(lines(s.stop())?.every((line) => line.startsWith(`${STORY}:`)));
});

test("a Stop from a folder below the repository root judges the shell-written files under it", () => {
  const s = session("aidd-pm", "claude");
  const cwd = path.join(s.root, "packages/app");
  s.start();
  s.put(`packages/app/${STORY}`, BROKEN_STORY);
  past(path.join(cwd, STORY), -60);
  s.shell("node write.cjs");
  const result = s.raw("check", stopPayload("claude", cwd));
  assert.equal(result.status, 0, result.stderr);
  assert.ok(lines(result.stdout)?.every((line) => line.startsWith(`${STORY}:`)));
});

const REVIEW_TASK = "aidd_docs/tasks/2026_12/2026_12_01_cart";
const RAW_REVIEW = fs.readFileSync(path.join(REPO, "plugins/aidd-dev/skills/05-review/assets/review-template.md"), "utf8");

test("a report written after a first answer from the task folder, then committed, is answered at the next turn end", () => {
  const a = `${REVIEW_TASK}/review.md`;
  const b = "aidd_docs/tasks/2026_12/2026_12_02_pay/review.md";
  const s = session("aidd-dev", "claude", { [a]: RAW_REVIEW });
  s.start();
  s.wrote(a);
  assert.ok(lines(s.stop())?.some((line) => line.startsWith(`${a}:`)));
  s.put(a, fillReview(RAW_REVIEW));
  s.wrote(a);
  assert.equal(s.stop(), "");
  s.put(b, RAW_REVIEW);
  // the host reports the shell's last folder as the cwd of the write
  const write = writePayload("claude", s.root, b);
  write.cwd = path.join(s.root, REVIEW_TASK);
  assert.equal(s.raw("mark", write).status, 0);
  fixtureGit(s.root, "add", "-A");
  fixtureGit(s.root, "commit", "--quiet", "-m", "x");
  s.shell("git commit");
  const found = lines(s.stop());
  assert.ok(found?.length > 0 && found.every((line) => line.startsWith(`${b}:`)), String(found));
});

/** A session whose project holds a task folder in one commit before it starts, so the start has a commit to remember. */
function committedSession(plugin, options) {
  const s = session(plugin, "claude", { "aidd_docs/tasks/README.md": "x\n" }, options);
  fixtureGit(s.root, "add", "-A");
  fixtureGit(s.root, "commit", "--quiet", "-m", "base");
  s.start();
  // the next writes land after the session start, at any clock resolution
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  return s;
}

/** The session's remembered start commit, wherever this copy keeps its state. */
const startCommitOf = (s) => fs.readdirSync(s.tmp, { recursive: true }).map(String).find((rel) => path.basename(rel) === `${SESSION}.head`);

test("a report a shell command wrote and committed in the turn is judged at its end, once", { skip: process.platform === "win32" }, () => {
  const report = `${REVIEW_TASK}/review.md`;
  const git = loggingGit();
  const s = committedSession("aidd-dev", { env: git.env });
  s.put(report, RAW_REVIEW);
  fixtureGit(s.root, "add", "-A");
  fixtureGit(s.root, "commit", "--quiet", "-m", "review");
  assert.equal(fixtureGit(s.root, "status", "--porcelain"), "", "git status sees nothing");
  s.shell("node write-review.cjs && git add -A && git commit -m review");
  const found = lines(s.stop());
  assert.ok(found?.length > 0 && found.every((line) => line.startsWith(`${report}:`)), String(found));
  s.shell("ls");
  assert.equal(s.stop(), "", "a change is told once");
  const scans = git.calls().filter((call) => / (status|diff) /u.test(call));
  const pathspec = (call) => call.slice(call.indexOf(" -- "));
  assert.ok(scans.some((call) => call.startsWith("-c core.fsmonitor=false diff ")), "the committed changes are asked for");
  for (const call of scans) assert.equal(pathspec(call), pathspec(scans[0]), call);
});

// each way a session moves HEAD onto commits other sessions merged on the remote default branch
const MOVES = {
  "a fast-forward pull": (g) => g("merge", "--quiet", "--ff-only", "origin/next"),
  "a checkout of the default branch": (g) => g("checkout", "--quiet", "--detach", "origin/next"),
  "a merge of the default branch": (g, own) => {
    own();
    g("merge", "--quiet", "--no-edit", "origin/next");
  },
  "a rebase on the default branch": (g, own) => {
    own();
    g("rebase", "--quiet", "origin/next");
  },
};

for (const [move, apply] of Object.entries(MOVES)) {
  test(`after ${move}, the turn judges its own report and none the move brought in`, { skip: process.platform === "win32" }, () => {
    const own = `${REVIEW_TASK}/review.md`;
    const merged = "aidd_docs/tasks/2026_12/2026_12_02_pay/review.md";
    const s = committedSession("aidd-dev");
    const g = (...args) => fixtureGit(s.root, ...args);
    const base = g("rev-parse", "HEAD").trim();
    s.put(merged, RAW_REVIEW);
    g("add", "-A");
    g("commit", "--quiet", "-m", "merged by another session");
    g("update-ref", "refs/remotes/origin/next", "HEAD");
    g("symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/next");
    g("reset", "--quiet", "--hard", base);
    let committed = false;
    apply(g, () => {
      s.put(own, RAW_REVIEW);
      g("add", "-A");
      g("commit", "--quiet", "-m", "own review");
      committed = true;
    });
    if (!committed) s.put(own, RAW_REVIEW);
    s.shell("git pull");
    const found = lines(s.stop());
    assert.ok(found?.some((line) => line.startsWith(`${own}:`)), String(found));
    assert.ok(found.every((line) => !line.startsWith(`${merged}:`)), String(found));
  });
}

test("a remote default branch that no longer resolves leaves the session's own commits judged", { skip: process.platform === "win32" }, () => {
  const own = `${REVIEW_TASK}/review.md`;
  const s = committedSession("aidd-dev");
  const g = (...args) => fixtureGit(s.root, ...args);
  g("symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/gone");
  s.put(own, RAW_REVIEW);
  g("add", "-A");
  g("commit", "--quiet", "-m", "own review");
  s.shell("git commit -am review");
  assert.ok(lines(s.stop())?.some((line) => line.startsWith(`${own}:`)));
});

test("a session's own commits stay judged once it pushes its branch, until the default branch holds them", { skip: process.platform === "win32" }, () => {
  const own = `${REVIEW_TASK}/review.md`;
  const s = committedSession("aidd-dev");
  const g = (...args) => fixtureGit(s.root, ...args);
  g("update-ref", "refs/remotes/origin/next", "HEAD");
  g("symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/next");
  s.put(own, RAW_REVIEW);
  g("add", "-A");
  g("commit", "--quiet", "-m", "own review");
  g("update-ref", "refs/remotes/origin/feat/review", "HEAD");
  s.shell("git push");
  assert.ok(lines(s.stop())?.some((line) => line.startsWith(`${own}:`)));
});

test("a start commit git cannot reach, or one that is no commit id, leaves the turn judged on what git status sees", () => {
  const report = `${REVIEW_TASK}/review.md`;
  const plantedDir = tempDir("artifact-planted-");
  const planted = path.join(plantedDir, "written-by-git");
  for (const start of ["0".repeat(40), `--output=${planted}`]) {
    const s = committedSession("aidd-dev");
    const stored = startCommitOf(s);
    assert.ok(stored, "the session start remembered its commit");
    fs.writeFileSync(path.join(s.tmp, stored), start);
    s.put(report, RAW_REVIEW);
    s.shell("node write-review.cjs");
    assert.ok(lines(s.stop())?.some((line) => line.startsWith(`${report}:`)), start);
  }
  assert.deepEqual(fs.readdirSync(plantedDir), [], "a stored start never reaches git as an option");
});

test("a Stop from inside a task folder judges the reports the turn wrote, by write or by shell", () => {
  const marked = `${REVIEW_TASK}/review.md`;
  const shelled = "aidd_docs/tasks/2026_12/2026_12_02_pay/review.md";
  const s = session("aidd-dev", "claude", { [marked]: RAW_REVIEW });
  s.start();
  s.wrote(marked);
  s.put(shelled, RAW_REVIEW);
  past(path.join(s.root, shelled), -60);
  s.shell("node write.cjs");
  const result = s.raw("check", stopPayload("claude", path.join(s.root, REVIEW_TASK)));
  assert.equal(result.status, 0, result.stderr);
  const found = lines(result.stdout) ?? [];
  for (const rel of [marked, shelled]) assert.ok(found.some((line) => line.startsWith(`${rel}:`)), `${rel} in ${found}`);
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
  let walked = 0;
  const found = findingsOf(stopInProcess("aidd-refine", s, { readdirSync: (dir) => (String(dir).startsWith(s.root) ? (walked += 1) : 0) }));
  assert.ok(found?.some((line) => line.startsWith(`${marked}:`)));
  assert.ok(found.every((line) => !line.startsWith(`${unmarked}:`)));
  assert.equal(walked, 0, `${walked} folders read`);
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
  assert.ok(found?.some((line) => line.startsWith(`${marked}:`)));
  assert.ok(found.every((line) => !line.startsWith(`${unmarked}:`)));
});

/** A git on PATH that logs each call's arguments, one line per call, then runs the real one. */
function loggingGit() {
  const bin = tempDir("artifact-logging-git-");
  const log = path.join(bin, "calls.log");
  const real = spawnSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();
  fs.writeFileSync(path.join(bin, "git"), `#!/bin/sh\necho "$*" >> "${log}"\nexec "${real}" "$@"\n`, { mode: 0o755 });
  const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, "utf8").split("\n").filter(Boolean) : []);
  return { env: { PATH: `${bin}${path.delimiter}${process.env.PATH}` }, calls };
}

test("a shell turn in a project holding none of the plugin's scope roots runs no git", { skip: process.platform === "win32" }, () => {
  const git = loggingGit();
  const s = session("aidd-pm", "claude", { "src/a.md": "x" }, { env: git.env });
  s.start();
  s.shell("ls");
  assert.equal(s.stop(), "");
  assert.deepEqual(git.calls(), []);
});

test("a shell turn asks git only about the plugin's scope roots the project holds", { skip: process.platform === "win32" }, () => {
  const git = loggingGit();
  const s = session("aidd-pm", "claude", {}, { env: git.env });
  s.start();
  s.put(STORY, BROKEN_STORY);
  past(path.join(s.root, STORY), -60);
  s.shell("node write.cjs");
  assert.ok(lines(s.stop())?.every((line) => line.startsWith(`${STORY}:`)));
  const scans = git.calls().filter((call) => / (status|ls-files) /u.test(call));
  assert.ok(scans.length > 0, "the turn's shell write is still looked for");
  for (const call of scans) assert.ok(call.endsWith(" -- aidd_docs/backlog/stories"), call);
});

test("a GIT_DIR left in the hook's environment does not hide the project's changes", () => {
  const report = "docs/x-shadow-report.md";
  const s = session("aidd-refine", "claude", {}, { env: { GIT_DIR: path.join(os.tmpdir(), "no-such-git-dir") } });
  s.start();
  s.put(report, "# nope\n");
  past(path.join(s.root, report), -60);
  s.shell("node write-report.cjs");
  assert.ok(lines(s.stop())?.some((line) => line.startsWith(`${report}:`)));
});

test("a shell turn reads each in-scope file once, however deep, though two contracts share the scope", () => {
  const s = session("aidd-dev", "claude");
  const files = 200;
  const tree = Array.from({ length: files }, (_, i) => `aidd_docs/tasks/a/b/c${i % 10}/f${i}.md`);
  for (const rel of tree) s.put(rel, "x");
  s.start();
  s.shell();
  let stats = 0;
  const answer = stopInProcess("aidd-dev", s, { statSync: () => (stats += 1) });
  assert.deepEqual(answer, []);
  assert.ok(stats >= files, `the scan ran: ${stats} stats`);
  // scope globs re-check folders, never files: a per-file re-read would double the count
  assert.ok(stats < 2 * files, `${stats} stats for ${files} files`);
});

test("a shell turn with no session start has no reference: silent, nothing walked", () => {
  const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY });
  s.shell();
  assert.equal(s.stop(), "");
});

test("the reference is the previous turn's end: a file modified before it is not told again", () => {
  const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY });
  s.start();
  past(path.join(s.root, STORY), 0);
  s.shell();
  assert.ok(lines(s.stop()));
  s.shell();
  assert.equal(s.stop(), "");
});

test("a compaction's second start keeps the reference: a shell write before it is still answered", () => {
  const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY });
  s.start();
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  s.put(STORY, BROKEN_STORY);
  s.shell();
  s.start();
  assert.ok(lines(s.stop()).every((line) => line.startsWith(`${STORY}:`)));
});

function fixtureGit(cwd, ...args) {
  const config = ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null"];
  const result = spawnSync("git", [...config, ...args], { cwd, env: ENV, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

function addWorktree(s, folder, tracked) {
  fixtureGit(s.root, "init", "--quiet");
  fixtureGit(s.root, "add", "--", ...tracked);
  fixtureGit(s.root, "commit", "--quiet", "-m", "Existing artifacts");
  for (const rel of tracked) past(path.join(s.root, rel), 3600);
  s.start();
  fixtureGit(s.root, "worktree", "add", "--quiet", folder);
  const root = path.join(s.root, folder);
  assert.equal(fixtureGit(root, "status", "--porcelain"), "");
  return root;
}

test("a shell turn ignores a committed shadow report freshly checked out below the project", () => {
  const report = "aidd_docs/tasks/x/x-shadow-report.md";
  const s = session("aidd-refine", "claude", { [report]: "# nope\n" });
  addWorktree(s, ".claude/worktrees/w", [report]);
  s.shell("echo done");
  assert.equal(s.stop(), "");
});

test("a shell turn in a new worktree keeps existing and new files changed by the turn", () => {
  const old = "aidd_docs/backlog/stories/old.md";
  const added = "aidd_docs/backlog/stories/added.md";
  const s = session("aidd-pm", "claude", { [STORY]: GOOD_STORY, [old]: BROKEN_STORY });
  const root = addWorktree(s, "scratch/w", [STORY, old]);
  fs.writeFileSync(path.join(root, STORY), BROKEN_STORY);
  fs.writeFileSync(path.join(root, added), BROKEN_STORY);
  s.shell("node rewrite-stories.cjs");
  const stop = () => s.raw("check", stopPayload("claude", root));
  const first = stop();
  assert.equal(first.status, 0, first.stderr);
  const found = lines(first.stdout);
  assert.ok(found.some((line) => line.startsWith(`${STORY}:`)));
  assert.ok(found.some((line) => line.startsWith(`${added}:`)));
  assert.ok(found.every((line) => !line.startsWith(`${old}:`)));
});

test("an explicit write in a new worktree is checked: the committed contents it leaves answer nothing, what it breaks is answered", () => {
  const s = session("aidd-pm", "claude", { [STORY]: OLD_STORY });
  const root = addWorktree(s, ".worktrees/w", [STORY]);
  const turn = () => {
    assert.equal(s.raw("mark", writePayload("claude", root, STORY)).status, 0);
    const result = s.raw("check", stopPayload("claude", root));
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  assert.equal(turn(), "");
  fs.writeFileSync(path.join(root, STORY), OLD_STORY.replace("## Acceptance", "## Acceptanze"));
  assert.ok(lines(turn())?.some((line) => line.startsWith(`${STORY}:1 `)));
});

test("a shell turn checks files that Git is told to skip in a new worktree", () => {
  const sparse = "aidd_docs/backlog/stories/sparse.md";
  const s = session("aidd-pm", "claude", { [STORY]: GOOD_STORY, [sparse]: GOOD_STORY });
  const root = addWorktree(s, ".worktrees/w", [STORY, sparse]);
  fixtureGit(root, "update-index", "--assume-unchanged", "--", STORY);
  fixtureGit(root, "update-index", "--skip-worktree", "--", sparse);
  for (const rel of [STORY, sparse]) fs.writeFileSync(path.join(root, rel), BROKEN_STORY);
  assert.equal(fixtureGit(root, "diff", "--name-only", "HEAD", "--"), "");
  s.shell("node rewrite-stories.cjs");
  const result = s.raw("check", stopPayload("claude", root));
  assert.equal(result.status, 0, result.stderr);
  const found = lines(result.stdout);
  assert.ok(found?.some((line) => line.startsWith(`${STORY}:`)));
  assert.ok(found.some((line) => line.startsWith(`${sparse}:`)));
});

test("a bad entry in scope does not silence the turn: a dangling link, an unreadable folder", (t) => {
  const s = session("aidd-dev", "claude", { [PLAN]: "# Plan\n", [PHASE]: "# nope\n" });
  try {
    fs.symlinkSync("/nonexistent", path.join(s.root, "aidd_docs/gone.md"));
  } catch {
    t.skip("symlinks cannot be created here");
    return;
  }
  const locked = path.join(s.root, "aidd_docs/locked");
  s.put("aidd_docs/locked/x.md", "x");
  const lock = typeof process.getuid === "function" && process.getuid() !== 0;
  if (lock) fs.chmodSync(locked, 0o000);
  try {
    s.start();
    s.wrote(PHASE);
    s.shell();
    assert.ok(lines(s.stop()).some((line) => line.includes(" PLAN-02 ")));
  } finally {
    if (lock) fs.chmodSync(locked, 0o700);
  }
});

test("a custom check that throws on a file names the file, the contract and the message", () => {
  const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY });
  const engine = path.join(hookFor("aidd-pm", "claude"), "lib/contracts/lib/engine.cjs");
  const original = fs.readFileSync(engine, "utf8");
  fs.writeFileSync(engine, `${original}\nmodule.exports.check = () => {\n  throw new Error("boom");\n};\n`);
  try {
    s.start();
    s.wrote(STORY);
    assert.deepEqual(lines(s.stop()), [`${STORY}: 02-user-stories: boom`]);
  } finally {
    fs.writeFileSync(engine, original);
  }
});

/** Hook runs of one session sharing a project and a temp folder, in installs placed by `dirs`. */
function shared(dirs) {
  const root = tempDir("artifact-project-");
  const tmp = tempDir("artifact-state-");
  fs.mkdirSync(path.join(root, path.dirname(STORY)), { recursive: true });
  fs.writeFileSync(path.join(root, STORY), BROKEN_STORY);
  const at = (plugin, goal, payload) => {
    const result = run(plugin, "claude", goal, payload, { tmp, dir: dirs[plugin] });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  return { root, at };
}

const LAYOUTS = {
  flat: (base, plugin) => path.join(base, ".claude/hooks", plugin),
  "plugin install": (base, plugin) => path.join(base, ".claude/plugins/cache/aidd", plugin, "2.8.0/hooks"),
};
for (const [layout, place] of Object.entries(LAYOUTS)) {
  for (const order of [["aidd-pm", "aidd-dev"], ["aidd-dev", "aidd-pm"]]) {
    test(`${layout}: two plugins marking the same story keep their own state, Stops in ${order.join(", ")} order`, () => {
      const base = tempDir("artifact-install-");
      const dirs = Object.fromEntries(["aidd-pm", "aidd-dev"].map((plugin) => [plugin, install(plugin, "claude", place(base, plugin))]));
      const s = shared(dirs);
      for (const plugin of ["aidd-pm", "aidd-dev"]) s.at(plugin, "start", startPayload("claude", s.root));
      for (const plugin of ["aidd-pm", "aidd-dev"]) s.at(plugin, "mark", writePayload("claude", s.root, STORY));
      const answers = Object.fromEntries(order.map((plugin) => [plugin, s.at(plugin, "check", stopPayload("claude", s.root))]));
      assert.ok(lines(answers["aidd-pm"]).every((line) => line.startsWith(`${STORY}:`)));
    });
  }
}

/** One hook run that does not block the test: parallel tool calls run their hooks at once. */
function runAsync(plugin, goal, payload, tmp) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(hookFor(plugin, "claude"), "artifacts.cjs"), goal], { cwd: os.tmpdir(), env: { ...ENV, TMPDIR: tmp, TEMP: tmp, TMP: tmp } });
    child.on("close", resolve);
    child.stdin.end(JSON.stringify(payload));
  });
}

test("marks written by parallel tool calls are all judged", async () => {
  const names = Array.from({ length: 4 }, (_, i) => `aidd_docs/backlog/stories/p${i}.md`);
  const s = session("aidd-pm", "claude", Object.fromEntries(names.map((rel) => [rel, BROKEN_STORY])));
  s.start();
  await Promise.all(names.map((rel) => runAsync("aidd-pm", "mark", writePayload("claude", s.root, rel), s.tmp)));
  const found = lines(s.stop());
  for (const rel of names) assert.ok(found.some((line) => line.startsWith(`${rel}:`)), rel);
});

// ---- a broken contract, the state folder ----

test("a copied contract made invalid is one line naming it, exit 0", () => {
  const s = session("aidd-pm", "claude", { [STORY]: GOOD_STORY });
  const contract = path.join(hookFor("aidd-pm", "claude"), "lib/contracts/02-user-stories/scripts/contract.json");
  const original = fs.readFileSync(contract, "utf8");
  fs.writeFileSync(contract, original.replace('"unit": "file"', '"unit": "nope"'));
  try {
    s.start();
    s.wrote(STORY);
    const found = lines(s.stop());
    assert.equal(found.length, 1);
    assert.match(found[0], /^02-user-stories: .*unit must be folder or file/u);
  } finally {
    fs.writeFileSync(contract, original);
  }
});

test("a state folder that is not private is neither written nor read", { skip: process.platform === "win32" }, () => {
  const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY });
  const own = path.join(s.tmp, `aidd-hooks-${process.getuid()}`);
  fs.mkdirSync(own, { mode: 0o755 });
  fs.chmodSync(own, 0o755);
  s.start();
  s.wrote(STORY);
  assert.equal(s.stop(), "");
  assert.deepEqual(fs.readdirSync(own), []);
});

test("a state folder that is not a folder is neither written nor replaced", { skip: process.platform === "win32" }, () => {
  const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY });
  const own = path.join(s.tmp, `aidd-hooks-${process.getuid()}`);
  fs.writeFileSync(own, "keep", { mode: 0o700 });
  s.start();
  s.wrote(STORY);
  assert.equal(s.stop(), "");
  assert.equal(fs.readFileSync(own, "utf8"), "keep");
});

test("a state folder this user does not own is neither written nor read", { skip: process.platform === "win32" }, () => {
  const preload = path.join(tempDir("artifact-preload-"), "other-user.cjs");
  fs.writeFileSync(preload, "const real = process.getuid;\nprocess.getuid = () => real.call(process) + 1;\n");
  const s = session("aidd-pm", "claude", { [STORY]: BROKEN_STORY }, { env: { NODE_OPTIONS: `--require ${preload}` } });
  s.start();
  s.wrote(STORY);
  assert.equal(s.stop(), "");
});

test("a turn end with no write creates no state folder", () => {
  const s = session("aidd-pm", "claude");
  assert.equal(s.stop(), "");
  assert.deepEqual(fs.readdirSync(s.tmp), []);
});

// ---- aidd-context: artifacts ride memory's single Stop entry ----

const MEMORY_FILES = ["project-brief.md", "architecture.md", "coding-assertions.md", "testing.md", "vcs.md", "ecosystem.md"];
const CONTEXT = {
  "aidd_docs/rules/x/r.md": "# nope\n",
  ".claude/agents/a.md": "# nope\n",
  ".claude/commands/c.md": "# nope\n",
  ".claude/skills/s/SKILL.md": "# nope\n",
};
const contextFiles = (extra = {}) => ({ ...Object.fromEntries(MEMORY_FILES.map((name) => [`aidd_docs/memory/${name}`, "# T\n\nShort.\n"])), ...extra });

test("aidd-context answers the four context artifacts in one answer", () => {
  const s = session("aidd-context", "claude", contextFiles(CONTEXT));
  s.start();
  for (const rel of Object.keys(CONTEXT)) s.wrote(rel);
  const found = lines(s.stop());
  for (const id of ["AGENT", "COMMAND", "RULE", "SKILL"]) assert.ok(found.some((line) => line.includes(` ${id}-`)), id);
});

// Only the hosts whose writer output passes the shared contract unchanged are in scope.
test("aidd-context: answers an agent or command written for another host in scope, not one out of scope", () => {
  const inScope = [".cursor/agents/a.md", ".opencode/agents/a.md", ".kilo/agents/a.md", ".github/agents/a.agent.md", ".agents/agents/a/agent.md", ".github/prompts/c.prompt.md", ".opencode/commands/c.md", ".kilo/commands/c.md"];
  const outOfScope = [".cursor/commands/c.md", ".cursor/rules/x.mdc", ".codex/agents/a.toml", ".codex/prompts/p.toml"];
  const all = [...inScope, ...outOfScope];
  const s = session("aidd-context", "claude", contextFiles(Object.fromEntries(all.map((rel) => [rel, "# nope\n"]))));
  s.start();
  for (const rel of all) s.wrote(rel);
  const found = lines(s.stop());
  for (const rel of inScope) assert.ok(found.some((line) => line.startsWith(`${rel}:`)), rel);
  for (const rel of outOfScope) assert.ok(!found.some((line) => line.startsWith(`${rel}:`)), rel);
});

test("aidd-context: answers a Kiro agent and skill, now that Kiro runs the turn-end check", () => {
  const written = [".kiro/agents/a.md", ".kiro/skills/s/SKILL.md"];
  const s = session("aidd-context", "claude", contextFiles(Object.fromEntries(written.map((rel) => [rel, "# nope\n"]))));
  s.start();
  for (const rel of written) s.wrote(rel);
  const found = lines(s.stop());
  for (const rel of written) assert.ok(found.some((line) => line.startsWith(`${rel}:`)), rel);
});

test("aidd-context: the shell turn answers the rule modified after the reference, not the older one", () => {
  const s = session("aidd-context", "claude", contextFiles({ "aidd_docs/rules/x/r.md": "# nope\n", "aidd_docs/rules/x/old.md": "# nope\n" }));
  past(path.join(s.root, "aidd_docs/rules/x/old.md"), 3600);
  s.start();
  past(path.join(s.root, "aidd_docs/rules/x/r.md"), -60);
  s.shell();
  const found = lines(s.stop());
  assert.ok(found.length > 0);
  assert.ok(found.every((line) => line.startsWith("aidd_docs/rules/x/r.md:")));
});

test("aidd-context: a shell turn naming none of them never answers skills, agents or commands, which an install writes", () => {
  const files = { ".claude/skills/s/SKILL.md": "# nope\n", ".claude/agents/a.md": "# nope\n", ".claude/commands/c.md": "# nope\n" };
  const s = session("aidd-context", "claude", contextFiles(files));
  s.start();
  for (const rel of Object.keys(files)) past(path.join(s.root, rel), -60);
  s.shell();
  assert.equal(s.stop(), "");
});

const SKILL = ".claude/skills/s/SKILL.md";
const heredoc = (rel) => `mkdir -p ${path.posix.dirname(rel)} && cat > ${rel} <<'EOF'\n# nope\nEOF`;

for (const host of HOSTS) {
  test(`${host}: aidd-context answers a skill, an agent and a command a shell command names and wrote`, () => {
    const files = { [SKILL]: "# nope\n", ".claude/agents/a.md": "# nope\n", ".claude/commands/c.md": "# nope\n" };
    const s = session("aidd-context", host, contextFiles(files));
    s.start();
    for (const rel of Object.keys(files)) past(path.join(s.root, rel), -60);
    s.shell(Object.keys(files).map(heredoc).join(" && "));
    const found = lines(s.stop());
    for (const id of ["AGENT", "COMMAND", "SKILL"]) assert.ok(found.some((line) => line.includes(` ${id}-`)), id);
  });
}

test("aidd-context: a skill a command names but did not change since the reference is silent", () => {
  const s = session("aidd-context", "claude", contextFiles({ [SKILL]: "# nope\n" }));
  past(path.join(s.root, SKILL), 3600);
  s.start();
  s.shell(`cat ${SKILL}`);
  assert.equal(s.stop(), "");
});

test("aidd-context: a skill named with Windows separators, or by its absolute path, is answered", () => {
  for (const name of [(root) => SKILL.replaceAll("/", "\\"), (root) => path.join(root, SKILL)]) {
    const s = session("aidd-context", "claude", contextFiles({ [SKILL]: "# nope\n" }));
    s.start();
    past(path.join(s.root, SKILL), -60);
    s.shell(`Set-Content ${name(s.root)} '# nope'`);
    assert.ok(lines(s.stop()).some((line) => line.startsWith(`${SKILL}:`)));
  }
});

test("aidd-context: a command naming a skill in one call is still read when another call of the turn names none", () => {
  const s = session("aidd-context", "claude", contextFiles({ [SKILL]: "# nope\n" }));
  s.start();
  past(path.join(s.root, SKILL), -60);
  s.shell(heredoc(SKILL));
  s.shell("echo done");
  assert.ok(lines(s.stop()).some((line) => line.startsWith(`${SKILL}:`)));
});

test("aidd-context: a skill the model wrote is still answered after a shell turn", () => {
  const s = session("aidd-context", "claude", contextFiles({ ".claude/skills/s/SKILL.md": "# nope\n" }));
  s.start();
  s.wrote(".claude/skills/s/SKILL.md");
  s.shell();
  assert.ok(lines(s.stop()).some((line) => line.startsWith(".claude/skills/s/SKILL.md:")));
});

test("a Stop answer holds at most 20 finding lines, then one line counting the rest", () => {
  const rels = Array.from({ length: 30 }, (_, i) => `aidd_docs/backlog/stories/s${i}.md`);
  const s = session("aidd-pm", "claude", Object.fromEntries(rels.map((rel) => [rel, BROKEN_STORY])));
  s.start();
  for (const rel of rels) s.wrote(rel);
  const found = lines(s.stop());
  assert.equal(found.length, 21);
  assert.match(found[20], /^\+\d+ more/u);
  assert.ok(found.slice(0, 20).every((line) => /^aidd_docs\/backlog\/stories\/s\d+\.md:/u.test(line)));
});

test("aidd-context: one answer continues the turn on the artifact findings alone, and shows the person memory's text too", () => {
  const team = "# P\n\n<!-- aidd_project_memory:start -->\n- Answer in French.\n<!-- aidd_project_memory:end -->\n";
  const s = session("aidd-context", "claude", contextFiles({ "CLAUDE.md": team, ".claude/agents/a.md": "# nope\n" }));
  s.put("aidd_docs/memory/internal/new.md", "# New\n");
  s.start();
  s.wrote(".claude/agents/a.md");
  const stdout = s.stop();
  const found = lines(stdout);
  assert.ok(found.some((line) => line.startsWith(".claude/agents/a.md:")));
  assert.ok(!found.some((line) => line.startsWith("aidd-context: CLAUDE.md holds a line")));
  const shown = JSON.parse(readHookOutput(stdout).answer).systemMessage.split("\n");
  assert.ok(shown.some((line) => line.startsWith(".claude/agents/a.md:")));
  assert.ok(shown.some((line) => line.startsWith("aidd-context: CLAUDE.md holds a line")));
});


// ---- the template a failing file must match ----

test("a failing templated file's block names its template once, by an absolute path that exists", () => {
  const review = "aidd_docs/tasks/x/review.md";
  const s = session("aidd-dev", "claude", { [review]: "# nope\n\n## Stray\n" });
  s.start();
  s.wrote(review);
  const stdout = s.stop();
  assert.ok(lines(stdout).length > 1, "several findings, one template line");
  const [line, ...rest] = templateLines(stdout);
  assert.deepEqual(rest, []);
  const [, file, template] = /^(\S+) template: (.+)$/u.exec(line);
  assert.equal(file, review);
  assert.ok(path.isAbsolute(template));
  assert.equal(template, path.join(hookFor("aidd-dev", "claude"), "lib/contracts/05-review/assets/review-template.md"));
  assert.ok(fs.existsSync(template));
});

test("a failing file whose contract has no template gets no template line", () => {
  const s = session("aidd-context", "claude", contextFiles({ ".claude/agents/a.md": "# nope\n" }));
  s.start();
  s.wrote(".claude/agents/a.md");
  const stdout = s.stop();
  assert.ok(lines(stdout).length > 0);
  assert.deepEqual(templateLines(stdout), []);
});

// ---- a flow's run: a turn may not end between two phases ----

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
