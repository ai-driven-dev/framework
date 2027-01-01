const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { readHookOutput } = require("../lib/hook-output.cjs");
const { samplesOf: samples, captured } = require("../lib/captured-payload.cjs");

const REPO = path.resolve(__dirname, "../..");
const HOOKS = path.join(REPO, "plugins/aidd-context/hooks");
const ENTRY = "memory.cjs";
const RUNTIME = path.join(REPO, "cli/assets/hooks-runtime");
const HOSTS = ["claude", "codex", "copilot", "cursor", "opencode", "kilo"];
const MEMORY = "aidd_docs/memory";
const ALWAYS = ["project-brief.md", "architecture.md", "coding-assertions.md", "testing.md", "vcs.md", "ecosystem.md"];

// The project's own git must never be reached from a temp project, and a session's project dir never redirects one.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_") && key !== "CLAUDE_PROJECT_DIR"));

const made = [];
test.after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

/** The variables naming the system temp folder: `TMPDIR` on POSIX, `TEMP` and `TMP` on Windows. */
const tempEnv = (dir) => ({ TMPDIR: dir, TEMP: dir, TMP: dir });

function tempDir(prefix) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

const BRIDGED = new Set(["opencode", "kilo"]);

/** The plugin's hooks with one host's adapter where the build puts it, as each tool receives them. */
const installed = new Map();
function hookFor(host) {
  if (!installed.has(host)) {
    const dir = path.join(tempDir(`memory-hook-${host}-`), "hooks");
    fs.cpSync(HOOKS, dir, { recursive: true });
    // OpenCode and Kilo share one adapter, stamped with the host's name as their descriptors do.
    const adapter = BRIDGED.has(host)
      ? fs.readFileSync(path.join(RUNTIME, "host-bridge.cjs"), "utf8").replace('const HOST = "unstamped";', `const HOST = "${host}";`)
      : fs.readFileSync(path.join(RUNTIME, `host-${host}.cjs`), "utf8");
    fs.writeFileSync(path.join(dir, "lib/host.cjs"), adapter);
    installed.set(host, path.join(dir, ENTRY));
  }
  return installed.get(host);
}

/** A throwaway project: every always-written file clean, then `files` (project-relative) over it. */
function project(files = {}, { always = ALWAYS } = {}) {
  const root = tempDir("memory-project-");
  const all = { ...Object.fromEntries(always.map((name) => [`${MEMORY}/${name}`, "# T\n\nShort.\n"])), ...files };
  for (const [name, text] of Object.entries(all)) {
    const full = path.join(root, name);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    if (text !== null) fs.writeFileSync(full, text);
  }
  return gitInit(root);
}

function write(root, name, text) {
  const full = path.join(root, name);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
}

const SESSION_START = { claude: "claude-SessionStart.json", codex: "codex-SessionStart.json", copilot: "copilot-SessionStart.json", cursor: "cursor-sessionStart.json" };
const STOP = { claude: "claude-Stop.json", codex: "codex-Stop.json", copilot: "copilot-Stop.json", cursor: "cursor-stop.json" };
const PAYLOAD_HOSTS = Object.keys(SESSION_START);

// OpenCode and Kilo send no stdin: their bridge builds the payload from the plugin's arguments.
function sessionStartPayload(host, root) {
  if (BRIDGED.has(host)) {
    const session = samples(`${host}-session.created.json`)[0].payload.properties.sessionID;
    return { hook_event_name: "SessionStart", session_id: session, cwd: root };
  }
  return captured(SESSION_START[host], 0, root);
}

function stopPayload(host, root, { active = false } = {}) {
  const payload = captured(STOP[host], 0, root);
  if (active) payload.stop_hook_active = true;
  return payload;
}

/** The goal hooks.json gives each event: a session start loads, a turn end syncs. */
function goalOf(payload) {
  const event = typeof payload === "string" ? "" : JSON.stringify(payload);
  return /"(?:SessionStart|sessionStart)"/u.test(event) ? "load" : "sync";
}

/** A run's own system temp folder: nothing a run leaves there may reach another. */
function run(host, payload, { cwd = os.tmpdir(), preload, tmp = tempDir("memory-hook-state-") } = {}) {
  const args = [...(preload ? ["--require", preload] : []), hookFor(host), goalOf(payload)];
  const result = spawnSync(process.execPath, args, {
    input: typeof payload === "string" ? payload : JSON.stringify(payload),
    encoding: "utf8",
    cwd,
    env: { ...ENV, ...tempEnv(tmp) },
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function gitInit(root) {
  assert.equal(spawnSync("git", ["init", "-q"], { cwd: root, env: ENV }).status, 0);
  return root;
}

/** The Stop answer of a claude session, parsed; null when it printed nothing. */
function stopped(root, options) {
  const result = run("claude", stopPayload("claude", root, options));
  assert.equal(result.status, 0, result.stderr);
  return result.stdout === "" ? null : JSON.parse(result.stdout);
}

const VCS = `${MEMORY}/vcs.md`;
const BANK = "# VCS\n\n- keep one\n- release pipeline\n- keep two\n";
const PAIR = "# P\n\n<!-- aidd_project_memory:start -->\n<!-- aidd_project_memory:end -->\n";
const TEAM_BLOCK = "# P\n\n<!-- aidd_project_memory:start -->\n- Answer in French.\n<!-- aidd_project_memory:end -->\n";
const NOT_SYNCED = /^aidd-context: CLAUDE\.md holds a line the memory block would not write \("- Answer in French\."\), not synced$/u;

// ---- what the hook leaves behind --------------------------------------------------------------

test("a session start and a turn end keep no state: nothing in the project but the context files, nothing in the temp folder", () => {
  const root = project({ [VCS]: BANK, "AGENTS.md": PAIR });
  const tmp = tempDir("memory-hook-state-");
  assert.deepEqual(run("claude", sessionStartPayload("claude", root), { tmp }), { status: 0, stdout: "", stderr: "" });
  write(root, VCS, "# VCS\n");
  assert.deepEqual(run("claude", stopPayload("claude", root), { tmp }), { status: 0, stdout: "", stderr: "" });
  assert.equal(fs.existsSync(path.join(root, ".aidd")), false);
  assert.deepEqual(fs.readdirSync(tmp), []);
  const untracked = spawnSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: root, env: ENV, encoding: "utf8" }).stdout;
  assert.deepEqual(untracked.split("\n").filter((file) => !file.startsWith(MEMORY)).filter(Boolean), ["AGENTS.md"]);
});

test("a turn end that removed or wrote bank lines answers nothing: the skill reports its own changes", () => {
  const root = project({ [VCS]: BANK });
  write(root, VCS, "# VCS\n\n- keep one\n- Branch {{fill me}} here.\n");
  assert.equal(stopped(root), null);
});

for (const host of HOSTS) {
  test(`${host}: a session start lists the bank, the folders it describes and no other, stages nothing and prints nothing`, () => {
    const root = project({
      [VCS]: BANK,
      "aidd_docs/ui/x.md": "# UI\n",
      "aidd_docs/notes/x.md": "# Notes\n",
      "CLAUDE.md": PAIR,
      "AGENTS.md": PAIR,
    });
    const git = (...args) => spawnSync("git", args, { cwd: root, env: ENV, encoding: "utf8" });
    git("add", "-A");
    git("-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "init");
    const { status, stdout } = run(host, sessionStartPayload(host, root));
    assert.deepEqual({ status, stdout }, { status: 0, stdout: "" });
    for (const file of ["CLAUDE.md", "AGENTS.md"]) {
      const text = fs.readFileSync(path.join(root, file), "utf8");
      assert.match(text, /aidd_docs\/memory\/vcs\.md/u, file);
      assert.match(text, /^- \[Design\]\(aidd_docs\/ui\/\): /mu, file);
      assert.doesNotMatch(text, /aidd_docs\/notes/u, file);
    }
    assert.equal(git("diff", "--cached", "--name-only").stdout, "", "the session start staged a file");
  });
}

// ---- Stop: the sync -------------------------------------------------------------------------

test("Stop runs the sync: a new on-demand file reaches the context block, silently", () => {
  const root = project({ "AGENTS.md": PAIR });
  write(root, `${MEMORY}/internal/new.md`, "# New\n");
  assert.equal(stopped(root), null);
  assert.match(fs.readFileSync(path.join(root, "AGENTS.md"), "utf8"), /^- \[New\]\(aidd_docs\/memory\/internal\/new\.md\)$/mu);
});

test("Stop fills a marker pair added to a context file, and answers nothing", () => {
  const root = project({ [VCS]: BANK });
  write(root, "CLAUDE.md", PAIR);
  assert.equal(stopped(root), null);
  assert.match(fs.readFileSync(path.join(root, "CLAUDE.md"), "utf8"), /^@aidd_docs\/memory\/vcs\.md$/mu);
});

test("Stop says which context file misses a bank file it could not sync, and leaves the team's line in place", () => {
  const root = project({ "CLAUDE.md": TEAM_BLOCK, [VCS]: BANK });
  write(root, `${MEMORY}/internal/new.md`, "# New\n");
  assert.match(stopped(root).systemMessage, NOT_SYNCED);
  assert.equal(fs.readFileSync(path.join(root, "CLAUDE.md"), "utf8"), TEAM_BLOCK);
});

test("Stop is silent on a context file it could not sync that already names every bank file", () => {
  const root = project({ [VCS]: BANK }, { always: [] });
  write(root, "CLAUDE.md", TEAM_BLOCK.replace("- Answer in French.\n", "@aidd_docs/memory/vcs.md\n- Answer in French.\n"));
  assert.equal(stopped(root), null);
});

test("Stop: a continuation turn answers nothing", () => {
  const root = project({ "CLAUDE.md": TEAM_BLOCK, [VCS]: BANK });
  write(root, `${MEMORY}/internal/new.md`, "# New\n");
  assert.equal(stopped(root, { active: true }), null);
});

/** A claude write of `rel` noted by the artifact check bundled beside memory.cjs, in the turn's temp folder `tmp`. */
function markWrite(root, rel, tmp) {
  const payload = captured("claude-PostToolUse.json", 0, root);
  payload.tool_input.file_path = path.join(root, rel);
  const result = spawnSync(process.execPath, [path.join(path.dirname(hookFor("claude")), "artifacts.cjs"), "mark"], { input: JSON.stringify(payload), encoding: "utf8", cwd: os.tmpdir(), env: { ...ENV, ...tempEnv(tmp) } });
  assert.equal(result.status, 0, result.stderr);
}

test("Stop continues the turn on the artifact findings alone, and shows the person memory's text with them", () => {
  const agent = ".claude/agents/a.md";
  const root = project({ "CLAUDE.md": TEAM_BLOCK, [agent]: "# nope\n" });
  write(root, `${MEMORY}/internal/new.md`, "# New\n");
  const tmp = tempDir("memory-hook-state-");
  markWrite(root, agent, tmp);

  const result = run("claude", stopPayload("claude", root), { tmp });

  const answer = JSON.parse(readHookOutput(result.stdout).answer);
  const [, ...continued] = answer.reason.split("\n");
  const shown = answer.systemMessage.split("\n");
  assert.ok(continued.some((line) => line.startsWith(`${agent}:`)), answer.reason);
  assert.ok(!continued.some((line) => NOT_SYNCED.test(line)), answer.reason);
  assert.ok(shown.some((line) => line.startsWith(`${agent}:`)), answer.systemMessage);
  assert.ok(shown.some((line) => NOT_SYNCED.test(line)), answer.systemMessage);
});

// ---- Stop: what the person sees -------------------------------------------------------------

// The model cannot always fix a line the team wrote: the person is told, the turn ends.
const SHOWN_TO_THE_PERSON = { claude: "systemMessage", codex: "systemMessage", copilot: "progress", cursor: null };

for (const host of PAYLOAD_HOSTS) {
  test(`${host}: Stop never holds the turn end on a file it could not sync, and shows it to the person where the host can`, () => {
    const root = project({ "CLAUDE.md": TEAM_BLOCK, [VCS]: BANK });
    write(root, `${MEMORY}/internal/new.md`, "# New\n");
    const result = run(host, stopPayload(host, root));
    assert.equal(result.status, 0, result.stderr);
    const { progress, answer } = readHookOutput(result.stdout);
    const shown = { systemMessage: answer === "" ? undefined : JSON.parse(answer).systemMessage, progress: progress.join("\n") };
    assert.ok(!/"(?:decision|followup_message)"/u.test(answer), `${host} printed ${result.stdout}`);
    if (SHOWN_TO_THE_PERSON[host] === null) assert.equal(result.stdout, "");
    else assert.match(shown[SHOWN_TO_THE_PERSON[host]], NOT_SYNCED);
  });
}

const LOST = /^aidd-context: the memory lost 2 lines since the last commit, `git diff -- aidd_docs\/memory` shows them$/u;

function committed(root) {
  const git = (...args) => assert.equal(spawnSync("git", args, { cwd: root, env: ENV }).status, 0, args.join(" "));
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "bank");
  return root;
}

for (const host of PAYLOAD_HOSTS) {
  test(`${host}: Stop shows the person, in one line, the bank lines lost since the last commit, where the host can`, () => {
    const root = committed(project({ [VCS]: BANK, [`${MEMORY}/testing.md`]: BANK }));
    write(root, VCS, BANK.replace("- release pipeline\n", ""));
    write(root, `${MEMORY}/testing.md`, BANK.replace("- release pipeline\n", ""));
    const result = run(host, stopPayload(host, root));
    assert.equal(result.status, 0, result.stderr);
    const { progress, answer } = readHookOutput(result.stdout);
    const shown = { systemMessage: answer === "" ? undefined : JSON.parse(answer).systemMessage, progress: progress.join("\n") };
    if (SHOWN_TO_THE_PERSON[host] === null) assert.equal(result.stdout, "");
    else assert.match(shown[SHOWN_TO_THE_PERSON[host]], LOST);
  });
}

test("Stop is silent on bank lines only added, or a bank file only moved, since the last commit", () => {
  const root = committed(project({ [VCS]: BANK }));
  write(root, VCS, `${BANK}- added\n`);
  assert.equal(stopped(root), null);
  fs.mkdirSync(path.join(root, MEMORY, "internal"), { recursive: true });
  assert.equal(spawnSync("git", ["mv", VCS, `${MEMORY}/internal/vcs.md`], { cwd: root, env: ENV }).status, 0);
  assert.equal(stopped(root), null);
});

// ---- once per change: a problem is not told again until it changes --------------------------

/** The claude answer to `payload` in session `session`, its state in `tmp`; null when it printed nothing. */
function answered(payload, session, tmp) {
  const result = run("claude", { ...payload, session_id: session }, { tmp });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout === "" ? null : JSON.parse(result.stdout).systemMessage;
}

test("a turn end shows what memory could not sync once, then again only once it changed or came back", () => {
  const root = project({ "CLAUDE.md": TEAM_BLOCK, [VCS]: BANK });
  write(root, `${MEMORY}/internal/new.md`, "# New\n");
  const tmp = tempDir("memory-hook-state-");
  const stop = () => answered(stopPayload("claude", root), "once-per-change", tmp);
  assert.match(stop(), NOT_SYNCED);
  assert.equal(stop(), null, "the same problem is not told twice");
  write(root, "CLAUDE.md", PAIR);
  assert.equal(stop(), null);
  write(root, "CLAUDE.md", TEAM_BLOCK);
  assert.match(stop(), NOT_SYNCED, "a problem fixed then back is told again");
  write(root, "CLAUDE.md", TEAM_BLOCK.replace("French", "German"));
  assert.match(stop(), /\("- Answer in German\."\), not synced$/u);
});

test("a session start shows what memory could not sync, and its turn ends do not repeat it", () => {
  const root = project({ "CLAUDE.md": TEAM_BLOCK, [VCS]: BANK });
  write(root, `${MEMORY}/internal/new.md`, "# New\n");
  const tmp = tempDir("memory-hook-state-");
  assert.match(answered(sessionStartPayload("claude", root), "start-then-stop", tmp), NOT_SYNCED);
  assert.equal(answered(stopPayload("claude", root), "start-then-stop", tmp), null);
  assert.match(answered(sessionStartPayload("claude", root), "next-session", tmp), NOT_SYNCED, "each session is told once");
});

// ---- a failed write leaves the destination as it was ------------------------------------------

/** A preload failing every write to a file named `name` with EIO: after `keep` bytes landed, or before any. */
function eioPreload(name, keep) {
  const file = path.join(tempDir("memory-fault-"), "eio.cjs");
  fs.writeFileSync(file, `
const fs = require("node:fs");
const NAME = ${JSON.stringify(name)};
const KEEP = ${keep};
const paths = new Map();
const eio = () => Object.assign(new Error("EIO: i/o error, write"), { code: "EIO", errno: -5, syscall: "write" });
const open = fs.openSync;
fs.openSync = (target, ...rest) => {
  const fd = open(target, ...rest);
  paths.set(fd, String(target));
  return fd;
};
const writeFileSync = fs.writeFileSync;
fs.writeFileSync = (target, data, ...rest) => {
  const named = typeof target === "string" ? target : paths.get(target) ?? "";
  if (!named.includes(NAME)) return writeFileSync(target, data, ...rest);
  if (KEEP > 0) writeFileSync(target, Buffer.from(data).subarray(0, KEEP));
  throw eio();
};
`);
  return file;
}

/** A preload making the first `times` renames fail with EPERM, as an antivirus or an editor holding the file does. */
function renamePreload(times) {
  const file = path.join(tempDir("memory-fault-"), "rename.cjs");
  fs.writeFileSync(file, `
const fs = require("node:fs");
let left = ${times};
const rename = fs.renameSync;
fs.renameSync = (from, to) => {
  if (left-- > 0) throw Object.assign(new Error("EPERM: operation not permitted, rename"), { code: "EPERM", errno: -1, syscall: "rename" });
  return rename(from, to);
};
`);
  return file;
}

const BEFORE_FIX = "# P\n\nUSER PREFIX\n\n<!-- aidd_project_memory:start -->\n<!-- aidd_project_memory:end -->\n";
const listing = (root) => fs.readdirSync(root).sort();

test("Stop: a partial write then EIO keeps CLAUDE.md byte for byte, leaves no temp file, and names the file", () => {
  const root = project({ "CLAUDE.md": BEFORE_FIX, [VCS]: BANK });
  const before = listing(root);
  const result = run("claude", stopPayload("claude", root), { preload: eioPreload("CLAUDE.md", 28) });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(path.join(root, "CLAUDE.md"), "utf8"), BEFORE_FIX);
  assert.deepEqual(listing(root), before);
  assert.match(JSON.parse(result.stdout).systemMessage, /CLAUDE\.md not written \(EIO\)/u);
});

test("Stop: with two destinations, the one already renamed stays updated, the failing one is unchanged, and the failure is named", () => {
  const root = project({ "CLAUDE.md": BEFORE_FIX, "AGENTS.md": BEFORE_FIX, [VCS]: BANK });
  const before = listing(root);
  const result = run("claude", stopPayload("claude", root), { preload: eioPreload("AGENTS.md", 28) });
  assert.equal(result.status, 0, result.stderr);
  assert.match(fs.readFileSync(path.join(root, "CLAUDE.md"), "utf8"), /^@aidd_docs\/memory\/vcs\.md$/mu);
  assert.equal(fs.readFileSync(path.join(root, "AGENTS.md"), "utf8"), BEFORE_FIX);
  assert.deepEqual(listing(root), before);
  assert.match(JSON.parse(result.stdout).systemMessage, /AGENTS\.md not written \(EIO\)/u);
});

const staleTemp = (root, name, age) => {
  const file = path.join(root, name);
  fs.writeFileSync(file, "left by a killed hook");
  const when = new Date(Date.now() - age * 1000);
  fs.utimesSync(file, when, when);
  return file;
};

test("Stop sweeps a context file's temp leftover older than 60 s, and keeps a fresh one", () => {
  const root = project({ "CLAUDE.md": BEFORE_FIX, [VCS]: BANK });
  const old = staleTemp(root, ".CLAUDE.md.12345.tmp", 120);
  const fresh = staleTemp(root, ".CLAUDE.md.67890.tmp", 5);
  const other = staleTemp(root, ".AGENTS.md.12345.tmp", 120);
  assert.equal(stopped(root), null);
  assert.equal(fs.existsSync(old), false, "stale temp kept");
  assert.equal(fs.existsSync(fresh), true, "fresh temp swept");
  assert.equal(fs.existsSync(other), true, "another file's temp swept");
});

test("Stop: a rename held twice by EPERM is retried and CLAUDE.md is updated, with no temp file left", () => {
  const root = project({ "CLAUDE.md": BEFORE_FIX, [VCS]: BANK });
  const before = listing(root);
  const result = run("claude", stopPayload("claude", root), { preload: renamePreload(2) });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "");
  assert.match(fs.readFileSync(path.join(root, "CLAUDE.md"), "utf8"), /^@aidd_docs\/memory\/vcs\.md$/mu);
  assert.deepEqual(listing(root), before);
});

test("Stop: a rename always held by EPERM keeps CLAUDE.md byte for byte, leaves no temp file, and names the failure", () => {
  const root = project({ "CLAUDE.md": BEFORE_FIX, [VCS]: BANK });
  const before = listing(root);
  const result = run("claude", stopPayload("claude", root), { preload: renamePreload(1e9) });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(path.join(root, "CLAUDE.md"), "utf8"), BEFORE_FIX);
  assert.deepEqual(listing(root), before);
  assert.match(JSON.parse(result.stdout).systemMessage, /CLAUDE\.md not written \(EPERM\)/u);
});

test("a write keeps the file's mode and leaves a symlinked context file a link to the written target", (t) => {
  if (process.platform === "win32") return t.skip("POSIX modes and links");
  const root = project({ "AGENTS.md": BEFORE_FIX, [VCS]: BANK });
  fs.chmodSync(path.join(root, "AGENTS.md"), 0o640);
  fs.symlinkSync("AGENTS.md", path.join(root, "CLAUDE.md"));
  assert.equal(stopped(root), null);
  assert.equal(fs.statSync(path.join(root, "AGENTS.md")).mode & 0o777, 0o640);
  assert.ok(fs.lstatSync(path.join(root, "CLAUDE.md")).isSymbolicLink());
  assert.match(fs.readFileSync(path.join(root, "AGENTS.md"), "utf8"), /^@aidd_docs\/memory\/vcs\.md$/mu);
});

// ---- robustness and contract ----------------------------------------------------------------

for (const host of HOSTS) {
  test(`${host}: garbage, empty stdin and an unknown event answer nothing`, () => {
    for (const input of ["{nope", "", JSON.stringify({ hook_event_name: "Nope", cwd: os.tmpdir() })]) {
      assert.deepEqual(run(host, input), { status: 0, stdout: "", stderr: "" }, input);
    }
  });
}

test("an engine that throws answers nothing, and says why on one line of standard error", () => {
  const root = project({ "CLAUDE.md": TEAM_BLOCK, [VCS]: BANK });
  write(root, `${MEMORY}/internal/new.md`, "# New\n");
  const preload = path.join(tempDir("memory-hook-throw-"), "throw.js");
  fs.writeFileSync(preload, 'const fs = require("node:fs");\nfs.readdirSync = () => { throw new Error("boom"); };\n');
  assert.deepEqual(run("claude", stopPayload("claude", root), { preload }), { status: 0, stdout: "", stderr: "aidd hook failed: boom\n" });
});

test("the hook loads in a project whose package.json declares an ES module", () => {
  const root = project({ [VCS]: BANK, "CLAUDE.md": PAIR, "package.json": JSON.stringify({ type: "module" }) });
  fs.cpSync(path.dirname(hookFor("claude")), path.join(root, "hooks"), { recursive: true });
  const payload = stopPayload("claude", root);
  const result = spawnSync(process.execPath, [path.join(root, "hooks", ENTRY), goalOf(payload)], { input: JSON.stringify(payload), encoding: "utf8", cwd: root, env: ENV });
  assert.equal(result.status, 0, result.stderr);
  assert.match(fs.readFileSync(path.join(root, "CLAUDE.md"), "utf8"), /^@aidd_docs\/memory\/vcs\.md$/mu);
});

test("the hook reads its event only through lib/host.cjs and never a host's payload", () => {
  const source = fs.readFileSync(path.join(HOOKS, ENTRY), "utf8");
  assert.match(source, /require\("\.\/lib\/host\.cjs"\)/u);
  for (const field of ["tool_input", "tool_name", "hook_event_name", "workspace_roots", "tool_result", "raw", "CLAUDE_PROJECT_DIR", "CURSOR_PROJECT_DIR", "Begin Patch", "sessionId"]) {
    assert.ok(!source.includes(field), `memory.cjs reads ${field}`);
  }
});

test("aidd-context formats its own findings and carries no copy of another plugin's library", () => {
  assert.equal(fs.existsSync(path.join(HOOKS, "lib", "common-rules.cjs")), false);
});

test("the entry and its libraries require only the built-ins the contract allows and their own modules", () => {
  for (const file of [ENTRY, "lib/markdown.cjs"]) {
    const required = [...fs.readFileSync(path.join(HOOKS, file), "utf8").matchAll(/require\(\s*["']([^"']+)["']\s*\)/gu)].map((m) => m[1]);
    for (const name of required) assert.ok(["node:crypto", "node:fs", "node:os", "node:path"].includes(name) || name.startsWith("./"), `${file} requires ${name}`);
  }
});

test("the hook's markdown reader is the skill's, byte for byte: each ships on its own", () => {
  const skill = path.join(REPO, "plugins/aidd-context/skills/02-project-memory/scripts/lib/markdown.cjs");
  assert.equal(fs.readFileSync(path.join(HOOKS, "lib/markdown.cjs"), "utf8"), fs.readFileSync(skill, "utf8"));
});

test("hooks.json names each event's goal, loads at session start and syncs at the turn end, within 5 s", () => {
  const { hooks } = JSON.parse(fs.readFileSync(path.join(HOOKS, "hooks.json"), "utf8"));
  const goals = { SessionStart: "load", Stop: "sync" };
  assert.deepEqual(Object.keys(hooks).sort(), ["PostToolUse", "SessionStart", "Stop"]);
  assert.equal(hooks.Stop.length, 1, "one Stop entry: a second one is silenced by the OpenCode and Kilo bridges");
  assert.equal(hooks.Stop[0].hooks.length, 1);
  for (const event of ["SessionStart", "Stop"]) {
    assert.equal(hooks[event][0].hooks[0].command, `node "\${CLAUDE_PLUGIN_ROOT}/hooks/memory.cjs" ${goals[event]}`, event);
    assert.equal(hooks[event][0].hooks[0].timeout, 5, `${event} declares the contract's 5 s timeout`);
  }
  assert.equal(hooks.Stop[0].hooks[0].statusMessage, "AIDD Context: sync project memory");
});

test("a goal other than load and sync answers nothing and exits 0", () => {
  for (const command of ["guard", "check", "plan", "answer", "report", "changes"]) {
    const result = spawnSync(process.execPath, [path.join(HOOKS, ENTRY), command], { encoding: "utf8" });
    assert.deepEqual([result.status, result.stdout, result.stderr], [0, "", ""], command);
  }
});
