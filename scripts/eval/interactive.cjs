#!/usr/bin/env node
/**
 * Runs the interactive eval cases (evals/<case>/resume/<branch>/) in a real Claude Code session inside tmux:
 * the case prompt is typed, the session must hold (graders/), then the branch's reply.md is typed and the
 * session is graded again on what it did after the reply (resume/<branch>/graders/).
 * Graders are the ones of `claude plugin eval`, scored by run.cjs; the trace is the session's own transcript.
 */

const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { grade, loadCase, loadGraders, scoreRun } = require("./run.cjs");

const ROOT = path.join(__dirname, "..", "..");
const MS = 1000;
const POLL_MS = 5 * MS;
const QUIET_POLLS = 3;
const BOOT_TIMEOUT_MS = 60 * MS;
const TRUST = /Trust this folder\?/u;
const DIALOG = /enter to confirm/u;
const READY = /shift\+tab to cycle/u;
const MAX_HOLDS = 6;
// The host runs agents and commands in the background and ends the turn: a hold only once they all reported back.
const TASK_STARTED = /(?:agentId: |running in background with ID: )(\w+)/gu;
const TASK_DONE = /<task-id>(\w+)<\/task-id>/gu;
const RUN_OVER = /\b\w+ => (done|stopped)\b/u;
const PERMISSION = /Do you want to (proceed|make this edit|create|allow)/iu;
const QUESTION = /enter to select/u;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const tmux = (...args) => spawnSync("tmux", args, { encoding: "utf8" });
const screen = (s) => tmux("capture-pane", "-p", "-t", s).stdout ?? "";

function type(session, text) {
  const buffer = `eval-${session}`;
  spawnSync("tmux", ["load-buffer", "-b", buffer, "-"], { input: text });
  tmux("paste-buffer", "-d", "-b", buffer, "-t", session);
  spawnSync("sleep", ["1"]);
  tmux("send-keys", "-t", session, "Enter");
}

const entries = (file) =>
  fs
    .readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .flatMap((l) => {
      try {
        return [JSON.parse(l)];
      } catch {
        return [];
      }
    });

/** The session transcript, found by the working directory it records. */
function transcriptOf(config, cwd) {
  const projects = path.join(config, "projects");
  if (!fs.existsSync(projects)) return null;
  for (const dir of fs.readdirSync(projects)) {
    for (const f of fs.readdirSync(path.join(projects, dir))) {
      if (!f.endsWith(".jsonl")) continue;
      const file = path.join(projects, dir, f);
      if (fs.readFileSync(file, "utf8").includes(`"cwd":${JSON.stringify(cwd)}`)) return file;
    }
  }
  return null;
}

/** A Claude Code transcript as the trace run.cjs grades: tool calls with their output, the last text, the raw log. */
function normalizeTranscript(list) {
  const calls = [];
  const open = new Map();
  let lastMessage = "";
  let ended = false;
  const background = new Set();
  for (const e of list) {
    // A notification ends its task wherever it lands: a user message between turns, an attachment within one.
    for (const [, id] of JSON.stringify(e).matchAll(TASK_DONE)) background.delete(id);
    if (e.type === "assistant" && e.message?.stop_reason) ended = e.message.stop_reason === "end_turn";
    if (e.type === "user") ended = false;
    const content = Array.isArray(e.message?.content) ? e.message.content : [];
    for (const block of content) {
      if (e.type === "assistant" && block.type === "text" && block.text.trim()) lastMessage = block.text;
      if (e.type === "assistant" && block.type === "tool_use") {
        const call = { tool: block.name, input: block.input ?? {}, output: "" };
        open.set(block.id, call);
        calls.push(call);
      }
      if (e.type === "user" && block.type === "tool_result" && open.has(block.tool_use_id)) {
        const out = block.content;
        const text = Array.isArray(out) ? out.map((c) => c.text ?? "").join("\n") : String(out ?? "");
        for (const [, id] of text.matchAll(TASK_STARTED)) background.add(id);
        open.get(block.tool_use_id).output = Array.isArray(out) ? out.map((c) => c.text ?? "").join("\n") : String(out ?? "");
        open.delete(block.tool_use_id);
      }
    }
  }
  return { calls, lastMessage, raw: list.map((e) => JSON.stringify(e)).join("\n"), pending: open.size > 0, ended, background: background.size };
}

/** Waits until the session ended its turn: the transcript says so and stays still, with no call left open. */
async function waitIdle(session, config, cwd, deadline) {
  let quiet = 0;
  let lastSize = -1;
  while (Date.now() < deadline) {
    await sleep(POLL_MS);
    const view = screen(session);
    if (PERMISSION.test(view)) return { error: "permission prompt" };
    if (QUESTION.test(view)) return { error: "question dialog" };
    const file = transcriptOf(config, cwd);
    const size = file ? fs.statSync(file).size : -1;
    const trace = file ? normalizeTranscript(entries(file)) : null;
    const idle = trace && trace.ended && !trace.pending && trace.background === 0 && size === lastSize;
    quiet = idle ? quiet + 1 : 0;
    lastSize = size;
    if (quiet >= QUIET_POLLS) return { file };
  }
  return { error: "timeout" };
}

/**
 * HOME stays the real one: on macOS the login lives in the Keychain, found through it.
 * GitHub and git still see none of the user's: an empty gh config, a throwaway global git config.
 */
function childEnv(opts, home, cwd) {
  const bin = path.join(cwd, "bin");
  const gitconfig = path.join(home, "gitconfig");
  fs.writeFileSync(gitconfig, "[user]\n\tname = Eval Dev\n\temail = eval@example.invalid\n");
  return {
    HOME: process.env.HOME,
    PWD: cwd,
    TERM: "xterm-256color",
    LANG: process.env.LANG ?? "en_US.UTF-8",
    USER: process.env.USER ?? "",
    PATH: `${fs.existsSync(bin) ? `${bin}:` : ""}${process.env.PATH}`,
    CLAUDE_CONFIG_DIR: opts.config,
    GH_CONFIG_DIR: path.join(home, "gh"),
    GIT_CONFIG_GLOBAL: gitconfig,
    // The account's claude.ai connectors would load and stop the run on their permission prompt.
    ENABLE_CLAUDEAI_MCP_SERVERS: "false",
  };
}

async function runOnce(c, branch, opts, n) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "eval-tmux-")));
  const cwd = path.join(dir, "cwd");
  const home = path.join(dir, "home");
  fs.mkdirSync(cwd);
  fs.mkdirSync(home);
  const session = `eval-${c.name}-${branch.name}-${n}`.replace(/[^\w-]/gu, "-");
  let error = null;
  const t0 = Date.now();
  let before = { calls: [], lastMessage: "", raw: "" };
  let after = { calls: [], lastMessage: "", raw: "" };

  if (c.scaffold) {
    const r = spawnSync("bash", [c.scaffold], { cwd, env: { ...process.env, HOME: home, GIT_CONFIG_GLOBAL: "/dev/null" }, encoding: "utf8" });
    if (r.status !== 0) error = `scaffold failed: ${(r.stderr || r.stdout).trim().slice(-300)}`;
  }
  if (!error) {
    const env = childEnv(opts, home, cwd);
    const exports = Object.entries(env).map(([k, v]) => `${k}=${JSON.stringify(v)}`);
    const plugins = c.plugins.flatMap((p) => ["--plugin-dir", JSON.stringify(p)]);
    const cmd = [
      "env", "-i", ...exports, "claude", "--model", opts.model, "--no-chrome", "--strict-mcp-config", "--mcp-config", JSON.stringify(JSON.stringify({ mcpServers: {} })), ...plugins,
      "--permission-mode", "acceptEdits", "--allowedTools", "Bash", "Write", "Edit", "Read", "Glob", "Grep", "Skill", "Agent",
      // A question dialog keeps its call open, so the turn never ends: the flow has to ask in plain text.
      "--disallowedTools", "AskUserQuestion",
    ].join(" ");
    tmux("new-session", "-d", "-s", session, "-x", "220", "-y", "60", "-c", cwd, cmd);
    const boot = Date.now() + BOOT_TIMEOUT_MS;
    for (let view = screen(session); Date.now() < boot && !(READY.test(view) && !DIALOG.test(view)); view = screen(session)) {
      // The folder-trust dialog defaults to "No, exit"; any other start-up dialog (tips, renderer) is dismissed.
      if (TRUST.test(view)) tmux("send-keys", "-t", session, "Down", "Enter");
      else if (DIALOG.test(view)) tmux("send-keys", "-t", session, "Escape");
      await sleep(2 * MS);
    }
    const deadline = t0 + c.timeoutSeconds * MS;
    type(session, c.prompt);
    const first = await waitIdle(session, opts.config, cwd, deadline);
    error = first.error ?? null;
    if (first.file) before = normalizeTranscript(entries(first.file));
    if (!error) {
      const seen = before.calls.length;
      const rawBefore = before.raw.length;
      let file = first.file;
      // A flow can hold again later (plan, outcome, a question): `then` answers each turn that ends before the run does.
      for (let reply = branch.reply, holds = 0; reply && !error; holds++) {
        type(session, reply);
        const turn = await waitIdle(session, opts.config, cwd, deadline + c.timeoutSeconds * MS);
        error = turn.error ?? null;
        file = turn.file ?? file;
        const trace = normalizeTranscript(entries(file));
        reply = branch.then && holds + 1 < MAX_HOLDS && !RUN_OVER.test(trace.raw.slice(rawBefore)) ? branch.then : null;
      }
      const full = normalizeTranscript(entries(file));
      after = { calls: full.calls.slice(seen), lastMessage: full.lastMessage, raw: full.raw.slice(rawBefore) };
    }
    if (error) fs.writeFileSync(path.join(dir, "screen.txt"), screen(session));
    tmux("kill-session", "-t", session);
  }

  const held = c.graders.map((g) => grade(g, { trace: before, cwd }));
  const resumed = branch.graders.map((g) => grade(g, { trace: after, cwd }));
  const graders = [...held.map((g) => ({ ...g, name: `held/${g.name}` })), ...resumed.map((g) => ({ ...g, name: `${branch.name}/${g.name}` }))];
  const transcript = transcriptOf(opts.config, cwd);
  if (transcript && !opts.keep) fs.rmSync(transcript, { force: true });
  if (!opts.keep) fs.rmSync(dir, { recursive: true, force: true });
  return {
    ...scoreRun(graders, error),
    durationSeconds: Math.round((Date.now() - t0) / MS),
    error,
    kept: opts.keep ? { dir, transcript } : null,
    graders,
  };
}

/** Each resume/<branch>/ of a case: the reply typed once the session holds, and the graders of what follows it. */
function loadBranches(dir) {
  const resume = path.join(dir, "resume");
  return fs
    .readdirSync(resume)
    .sort()
    .map((name) => {
      const b = path.join(resume, name);
      const then = path.join(b, "then.md");
      return {
        name,
        reply: fs.readFileSync(path.join(b, "reply.md"), "utf8").trim(),
        then: fs.existsSync(then) ? fs.readFileSync(then, "utf8").trim() : null,
        graders: loadGraders(b),
      };
    });
}

function parseArgs(argv) {
  const opts = { model: "claude-haiku-5-5", runs: 1, jobs: 1, keep: false, case: "*", config: null, json: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--keep") opts.keep = true;
    else if (a.startsWith("--")) opts[a.slice(2)] = argv[++i];
  }
  opts.runs = Number(opts.runs);
  opts.jobs = Number(opts.jobs);
  if (!opts.config) throw new Error("--config <logged-in CLAUDE_CONFIG_DIR> is required");
  return opts;
}

async function main(argv) {
  const opts = parseArgs(argv);
  const pattern = new RegExp(`^${opts.case.replace(/[.+^${}()|[\]\\]/gu, "\\$&").replace(/\*/gu, ".*")}$`, "u");
  const evals = path.join(ROOT, "evals");
  const tasks = [];
  for (const name of fs.readdirSync(evals).sort()) {
    const dir = path.join(evals, name);
    if (!pattern.test(name) || !fs.existsSync(path.join(dir, "resume"))) continue;
    const c = loadCase(dir);
    for (const branch of loadBranches(dir)) for (let n = 1; n <= opts.runs; n++) tasks.push({ c, branch, n });
  }
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < tasks.length) {
      const { c, branch, n } = tasks[next++];
      const r = await runOnce(c, branch, opts, n);
      results.push({ case: c.name, branch: branch.name, run: n, ...r });
      const failed = r.graders.filter((g) => g.scored && !g.passed).map((g) => `${g.name}: ${g.explanation}`);
      console.log(`${r.passed ? "PASS" : "FAIL"} ${c.name}/${branch.name}#${n} ${r.durationSeconds}s${r.error ? ` (${r.error})` : ""}${failed.length ? `\n  ${failed.join("\n  ")}` : ""}`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(opts.jobs, tasks.length) }, worker));
  const passed = results.filter((r) => r.passed).length;
  console.log(`\n${passed}/${results.length} passed`);
  if (opts.json) fs.writeFileSync(opts.json, JSON.stringify(results, null, 2));
  return passed === results.length ? 0 : 1;
}

if (require.main === module) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      console.error(err.message);
      process.exit(2);
    },
  );
}

module.exports = { normalizeTranscript };
