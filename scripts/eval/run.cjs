#!/usr/bin/env node
/**
 * Runs the eval cases of `claude plugin eval` (evals/<flow>/<case>/) on OpenCode or Codex.
 * A host stream is normalized into Claude-named tool calls so the graders read unchanged;
 * only deterministic graders score, `llm` and `baseline` are reported unscored.
 */

const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");

const ROOT = path.join(__dirname, "..", "..");
const CLI = path.join(ROOT, "cli", "dist", "cli.js");
const FRONTMATTER = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/;
const SKIPPED_DIRS = new Set([".git", "node_modules"]);
const MS = 1000;
const DEFAULT_TIMEOUT_SECONDS = 300;
const DEFAULT_RUNS = 3;
const KILL_GRACE_MS = 2000;
const SKILL_PATH = /(?:\/([^/\s'"]+)\/\d[^/\s'"]*)?\/?skills\/([^/\s'"]+)\/SKILL\.md/g;

function splitFrontmatter(text) {
  const m = FRONTMATTER.exec(text);
  return m ? { data: yaml.load(m[1]) ?? {}, body: m[2] } : { data: {}, body: text };
}

/** The graders/ of a case folder, or of a branch folder under it. */
function loadGraders(dir) {
  const gradersDir = path.join(dir, "graders");
  if (!fs.existsSync(gradersDir)) return [];
  return fs
    .readdirSync(gradersDir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => {
      const { type, weight = 1, ...config } = splitFrontmatter(fs.readFileSync(path.join(gradersDir, f), "utf8")).data;
      return { name: f.slice(0, -3), type, weight, config };
    });
}

function loadCase(dir) {
  const meta = yaml.load(fs.readFileSync(path.join(dir, "case.yaml"), "utf8")) ?? {};
  const { data, body } = splitFrontmatter(fs.readFileSync(path.join(dir, "prompt.md"), "utf8"));
  const graders = loadGraders(dir);
  const script = meta.context?.scaffold_script;
  return {
    name: meta.name ?? path.basename(dir),
    dir,
    runs: meta.runs,
    scaffold: script ? path.join(dir, script) : null,
    plugins: (data.plugins ?? []).map((p) => path.resolve(dir, p)),
    timeoutSeconds: data.timeout_seconds ?? DEFAULT_TIMEOUT_SECONDS,
    prompt: body.trim(),
    graders,
  };
}

// ---- host streams to Claude-shaped calls

const lines = (raw) =>
  raw
    .split("\n")
    .filter(Boolean)
    .flatMap((l) => {
      try {
        return [JSON.parse(l)];
      } catch {
        return [];
      }
    });

/** The OpenCode build names a skill `<plugin>-<skill>`; every other host says `<plugin>:<skill>`. */
const FLAT_SKILL = /^(aidd-[a-z]+)-(\d{2}-.+)$/u;

function opencodeInput(tool, i) {
  switch (tool) {
    case "bash":
      return ["Bash", { command: i.command }];
    case "read":
      return ["Read", { file_path: i.filePath }];
    case "write":
      return ["Write", { file_path: i.filePath, content: i.content }];
    case "edit":
      return ["Edit", { file_path: i.filePath, old_string: i.oldString, new_string: i.newString }];
    case "glob":
      return ["Glob", { pattern: i.pattern, path: i.path }];
    case "grep":
      return ["Grep", { pattern: i.pattern, path: i.path, glob: i.include }];
    case "skill":
      return ["Skill", { skill: i.name?.replace(FLAT_SKILL, "$1:$2") }];
    case "task":
      return ["Agent", { subagent_type: i.subagent_type, prompt: i.prompt, description: i.description }];
    default:
      return null;
  }
}

function normalizeOpencode(raw) {
  const calls = [];
  let lastMessage = "";
  for (const { type, part } of lines(raw)) {
    if (type === "text") lastMessage = part.text;
    if (type !== "tool_use") continue;
    const mapped = opencodeInput(part.tool, part.state?.input ?? {});
    if (mapped) calls.push({ tool: mapped[0], input: mapped[1], output: part.state?.output ?? "" });
  }
  return { calls, lastMessage, raw };
}

/** Codex loads a skill by reading its SKILL.md, so a command naming one also loads that skill. */
function skillsRead(command) {
  return [...command.matchAll(SKILL_PATH)].map(([, plugin, name]) => (plugin ? `${plugin}:${name}` : name));
}

/** Codex's JSON stream omits each spawn, so the saved session gives the calls when there is one. */
function rolloutCalls(rollout) {
  const calls = [];
  const outputs = new Map();
  for (const { type, payload: p } of lines(rollout)) {
    if (type !== "response_item") continue;
    if (p.type === "custom_tool_call_output") outputs.set(p.call_id, typeof p.output === "string" ? p.output : p.output.map((o) => o.text ?? "").join(""));
    if (p.type === "custom_tool_call" && /\bexec_command\(/u.test(p.input)) {
      calls.push({ tool: "Bash", input: { command: p.input }, id: p.call_id });
      for (const skill of skillsRead(p.input)) calls.push({ tool: "Skill", input: { skill }, output: "" });
    }
    if (p.type === "custom_tool_call" && p.input.includes("*** Begin Patch")) calls.push({ tool: "Write", input: { patch: p.input }, output: "" });
    if (p.type === "function_call" && p.name === "spawn_agent") {
      const { agent_type: role, task_name: task } = JSON.parse(p.arguments);
      calls.push({ tool: "Agent", input: { subagent_type: role, description: task }, output: "" });
    }
  }
  return calls.map(({ id, ...c }) => (c.tool === "Bash" ? { ...c, output: outputs.get(id) ?? "" } : c));
}

function normalizeCodex(raw, rollout = "") {
  const calls = [];
  let lastMessage = "";
  for (const { type, item } of lines(raw)) {
    if (type !== "item.completed") continue;
    if (item.type === "agent_message") lastMessage = item.text;
    if (item.type === "command_execution") {
      calls.push({ tool: "Bash", input: { command: item.command }, output: item.aggregated_output ?? "" });
      for (const skill of skillsRead(item.command)) calls.push({ tool: "Skill", input: { skill }, output: "" });
    }
  }
  return { calls: rollout ? rolloutCalls(rollout) : calls, lastMessage, raw };
}

/** The session a run started is the one whose metadata names no parent. */
function mainRollout(home) {
  const dir = path.join(home, ".codex", "sessions");
  if (!fs.existsSync(dir)) return "";
  for (const f of fs.readdirSync(dir, { recursive: true })) {
    if (!/rollout-.*\.jsonl$/u.test(f)) continue;
    const text = fs.readFileSync(path.join(dir, f), "utf8");
    const [meta] = lines(text);
    if (meta?.type === "session_meta" && !meta.payload.parent_thread_id) return text;
  }
  return "";
}

/** Without its rollout a codex trace holds no spawn: a `max: 0` Agent grader would pass on nothing. */
const missingRollout = (host, home) => (host === "codex" && !mainRollout(home) ? "codex wrote no session rollout" : null);

const NORMALIZE = { opencode: normalizeOpencode, codex: normalizeCodex };

// ---- graders

function globToRegExp(glob) {
  const body = glob
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*\//g, "\u0000")
    .replace(/\*\*/g, "\u0001")
    .replace(/\*/g, "[^/]*")
    .replace(/\?/g, "[^/]")
    .replace(/\u0000/g, "(?:.*/)?")
    .replace(/\u0001/g, ".*");
  return new RegExp(`^${body}$`);
}

function listFiles(dir, base = "") {
  return fs.readdirSync(path.join(dir, base), { withFileTypes: true }).flatMap((e) => {
    const rel = path.posix.join(base, e.name);
    if (e.isDirectory()) return SKIPPED_DIRS.has(e.name) ? [] : listFiles(dir, rel);
    return [rel];
  });
}

const callsOf = (trace, spec) => {
  const { tool, input_match: match } = typeof spec === "string" ? { tool: spec } : spec;
  const re = match ? new RegExp(match) : null;
  return trace.calls.flatMap((c, index) => (c.tool === tool && (!re || re.test(JSON.stringify(c.input))) ? [index] : []));
};

const verdict = (passed, explanation) => ({ passed, explanation });

const GRADE = {
  tool_used({ tool, min = 1, max = Number.POSITIVE_INFINITY, ...rest }, { trace }) {
    const n = callsOf(trace, { tool, input_match: rest.input_match }).length;
    const range = `${min}..${Number.isFinite(max) ? max : "∞"}`;
    return verdict(n >= min && n <= max, `${tool} called ${n}x (expected ${range})`);
  },
  tool_order({ before, after }, { trace }) {
    const name = (s) => (typeof s === "string" ? s : s.tool);
    const [b] = callsOf(trace, before);
    const [a] = callsOf(trace, after);
    if (b === undefined) return verdict(false, `"before" tool ${name(before)} never called`);
    if (a === undefined) return verdict(false, `"after" tool ${name(after)} never called`);
    return verdict(b < a, `${name(before)}@${b} ${b < a ? "precedes" : "does not precede"} ${name(after)}@${a}`);
  },
  regex({ pattern, flags = "", target = "last_message", match = "contains" }, { trace, cwd }) {
    let text;
    let where;
    if (target === "trace") {
      const rendered = trace.calls.map((c) => `${c.tool} ${JSON.stringify(c.input)}\n${c.output}`).join("\n");
      text = `${trace.raw}\n${rendered}`;
      where = "trace";
    } else if (target === "last_message") {
      text = trace.lastMessage;
      where = "last message";
    } else {
      // A glob reads every file it matches: an artifact's name differs from one flow to the next.
      const re = globToRegExp(target.path);
      const files = /[*?]/u.test(target.path) ? listFiles(cwd).filter((f) => re.test(f)) : [target.path].filter((f) => fs.existsSync(path.join(cwd, f)));
      if (!files.length) return verdict(false, `file ${target.path} missing`);
      text = files.map((f) => fs.readFileSync(path.join(cwd, f), "utf8")).join("\n");
      where = `file ${target.path}`;
    }
    const found = new RegExp(pattern, flags).test(text);
    if (match === "not_contains") return verdict(!found, found ? `pattern found in ${where}` : "pattern absent as expected");
    return verdict(found, found ? `matched ${pattern}` : `pattern not found in ${where}`);
  },
  file_exists({ path: glob, exists = true }, { cwd }) {
    const re = globToRegExp(glob);
    const found = listFiles(cwd).some((f) => re.test(f));
    if (exists) return verdict(found, found ? `${glob} exists as expected` : `${glob} missing (expected present)`);
    return verdict(!found, found ? `${glob} exists (expected absent)` : `${glob} absent as expected`);
  },
};

function grade({ name, type, weight, config }, ctx) {
  const base = { name, weight };
  if (!GRADE[type]) return { ...base, passed: false, scored: false, explanation: `skipped: ${type} is not deterministic` };
  return { ...base, ...GRADE[type](config, ctx), scored: true };
}

/** Grades one trace; a prefix (`held`, a branch name) tells the phases of a resumed run apart. */
const gradeAll = (graders, trace, cwd, prefix) =>
  graders.map((g) => {
    const r = grade(g, { trace, cwd });
    return prefix ? { ...r, name: `${prefix}/${r.name}` } : r;
  });

/** What a run did once the reply was typed: the message is the model's own after it, empty if it wrote no text. */
const afterReply = (held, full, tail) => ({ calls: full.calls.slice(held.calls.length), lastMessage: tail.lastMessage, raw: tail.raw });

/** A flow can hold again later (plan, outcome, a question): `then` answers each turn that ends before the run does. */
async function answerHolds(branch, { turn, over }) {
  let error = null;
  for (let reply = branch.reply, holds = 0; reply && !error; holds++) {
    error = await turn(reply);
    reply = !error && branch.then && holds + 1 < MAX_HOLDS && !over() ? branch.then : null;
  }
  return error;
}

/** An errored or timed-out run scores 0, as does one with nothing scored: its graders only saw what it left unfinished. */
function scoreRun(results, error = null) {
  const scored = results.filter((r) => r.scored);
  const total = scored.reduce((s, r) => s + r.weight, 0);
  if (error || !scored.length || !total) return { score: 0, passed: false };
  return { score: scored.reduce((s, r) => s + (r.passed ? r.weight : 0), 0) / total, passed: scored.every((r) => r.passed) };
}

// ---- running a host

/** The last error a host wrote, so a failed run says why instead of only its exit code. */
function failureCause(raw) {
  const errors = raw.split("\n").map((line) => line.trim()).filter((line) => /error/iu.test(line));
  const last = errors.at(-1) ?? "";
  try {
    const event = JSON.parse(last);
    return String(event.error?.message ?? event.message ?? last);
  } catch {
    return last;
  }
}

const MAX_HOLDS = 6;
/** The run records under aidd_docs/ (flow.json), the last written first. */
function runRecords(cwd) {
  const root = path.join(cwd, "aidd_docs");
  if (!fs.existsSync(root)) return [];
  return fs
    .readdirSync(root, { recursive: true })
    .filter((f) => path.basename(f) === "flow.json")
    .flatMap((f) => {
      try {
        // One descriptor for the date and the content: a record rewritten in between cannot pair them wrong.
        const fd = fs.openSync(path.join(root, f), "r");
        try {
          return [{ mtime: fs.fstatSync(fd).mtimeMs, record: JSON.parse(fs.readFileSync(fd, "utf8")) }];
        } finally {
          fs.closeSync(fd);
        }
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.mtime - a.mtime)
    .map((r) => r.record);
}

/** A run is over once its record reaches any end: the runtime says nothing on a stop end, so the trace cannot tell. */
const runEnded = (cwd) => runRecords(cwd).some((r) => r.ended === true);

const OUTPUT_CAP = 600;
const LAST_CAP = 1500;
const LIST_CAP = 60;
const TOKENS = [
  /\b(?:sk|pk)-[\w-]{16,}/gu,
  /\b(?:gh[pousr]_|github_pat_)\w{20,}/gu,
  /\bxox[abpr]-[\w-]{10,}/gu,
  /\beyJ[\w-]+\.[\w-]+\.[\w-]+/gu,
  // Long base64-like: mixed case with a digit, so a slug or a path stays readable.
  /(?<![\w/-])(?=[\w+=-]*\d)(?=[\w+=-]*[a-z])(?=[\w+=-]*[A-Z])[\w+=-]{40,}/gu,
];
const redact = (text, cap) => TOKENS.reduce((t, re) => t.replace(re, "[redacted]"), String(text ?? "")).slice(0, cap);
const FLOW_STATE = /flow-state\.cjs[ \t]+([^\n]*)/u;

/**
 * What a failed run needs to be read without rerunning it, from the parsed trace and the run record:
 * no environment, no file of the home, tokens redacted.
 */
/** Tokens the session reported, input with its cache. A Claude Code result holds the totals, subagents included; its streamed messages undercount output. Codex counts cache within input. */
function tokensOf(raw) {
  const seen = new Set();
  let input = 0;
  let output = 0;
  let found = false;
  for (const e of lines(raw)) {
    const u = e.message?.usage;
    if (e.type === "assistant" && u && !seen.has(e.message.id)) {
      seen.add(e.message.id);
      input += (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
      output += u.output_tokens ?? 0;
      found = true;
    }
    if (e.type === "turn.completed" && e.usage) {
      input += e.usage.input_tokens ?? 0;
      output += e.usage.output_tokens ?? 0;
      found = true;
    }
    const t = e.type === "step_finish" ? e.part?.tokens : undefined;
    if (t) {
      input += (t.input ?? 0) + (t.cache?.read ?? 0) + (t.cache?.write ?? 0);
      output += (t.output ?? 0) + (t.reasoning ?? 0);
      found = true;
    }
  }
  const result = lines(raw).findLast((e) => e.type === "result" && e.modelUsage);
  if (result) {
    const models = Object.values(result.modelUsage);
    return {
      input: models.reduce((n, m) => n + (m.inputTokens ?? 0) + (m.cacheReadInputTokens ?? 0) + (m.cacheCreationInputTokens ?? 0), 0),
      output: models.reduce((n, m) => n + (m.outputTokens ?? 0), 0),
    };
  }
  return found ? { input, output } : null;
}

function digest(trace, cwd, graders) {
  const record = runRecords(cwd)[0];
  const runtime = trace.calls.flatMap((c) => {
    const args = c.tool === "Bash" ? FLOW_STATE.exec(c.input.command ?? "")?.[1] : undefined;
    return args === undefined ? [] : [{ args: redact(args.replace(/["'})\s;]+$/u, ""), OUTPUT_CAP), output: redact(c.output, OUTPUT_CAP) }];
  });
  return {
    flow: record ? { at: record.at, waiting: record.waiting, answer: record.answer, ended: record.ended, route: record.route } : null,
    runtime: runtime.slice(-LIST_CAP),
    agents: trace.calls.filter((c) => c.tool === "Agent").map((c) => ({ type: redact(c.input.subagent_type, OUTPUT_CAP), description: redact(c.input.description, OUTPUT_CAP) })),
    last: redact(trace.lastMessage, LAST_CAP),
    failed: graders.filter((g) => g.scored && !g.passed).map((g) => g.name),
    tokens: tokensOf(trace.raw),
  };
}

/** One line of a digest for the log: the route taken and where the run stands. */
function digestLine({ flow, tokens }) {
  if (!flow) return "no run record";
  const route = (flow.route ?? []).map((s) => `${s.phase}:${s.outcome}`).join(" > ") || "-";
  const state = flow.ended ? " (ended)" : flow.waiting ? ` (waiting ${flow.waiting})` : "";
  return `route ${route} | at ${flow.at}${state}${tokens ? ` | tokens ${tokens.input} in, ${tokens.output} out` : ""}`;
}
const prefixed = (cause) => (cause ? `: ${cause.slice(0, 300)}` : "");

/** OpenCode retries a refused call in silence and only logs it, so a timeout names the last logged error. */
function hostLogCause(home) {
  const dir = path.join(home, ".local", "share", "opencode", "log");
  if (!fs.existsSync(dir)) return "";
  const errors = fs
    .readdirSync(dir)
    .flatMap((f) => fs.readFileSync(path.join(dir, f), "utf8").split("\n"))
    .filter((l) => /level=ERROR/u.test(l));
  const last = errors.at(-1) ?? "";
  return last.match(/error\.error="([^"]*)"/u)?.[1] ?? last;
}

function exec(cmd, args, { cwd, env, timeoutMs, outFile }) {
  return new Promise((resolve) => {
    const out = outFile ? fs.openSync(outFile, "w") : "ignore";
    const child = spawn(cmd, args, { cwd, env, detached: true, stdio: ["ignore", out, out] });
    let timedOut = false;
    let killTimer;
    const kill = (signal) => {
      try {
        process.kill(-child.pid, signal);
      } catch {}
    };
    const timer = setTimeout(() => {
      timedOut = true;
      kill("SIGTERM");
      killTimer = setTimeout(() => kill("SIGKILL"), KILL_GRACE_MS);
    }, timeoutMs);
    let finished = false;
    const finish = (result) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      clearTimeout(killTimer);
      if (outFile) fs.closeSync(out);
      resolve({ timedOut, ...result });
    };
    child.on("close", (code) => finish({ code }));
    child.on("error", (e) => finish({ code: 1, spawnError: e.code ?? e.message }));
  });
}

const AUTH = {
  opencode: [".local/share/opencode/auth.json"],
  codex: [".codex/auth.json"],
};

const SECRET_ENV = /^(GH_|GITHUB_|XDG_|CODEX_HOME$)|(TOKEN|API_KEY|SECRET|PASSWORD)/u;

/** PWD too: a host resolving its project from it would otherwise work in the caller's directory. The caller's own logins stay out: the host runs with the copied auth only. */
function isolatedEnv(home, cwd) {
  const env = { ...process.env, HOME: home, PWD: cwd };
  for (const k of Object.keys(env)) if (SECRET_ENV.test(k)) delete env[k];
  env.PATH = `${path.join(cwd, "bin")}${path.delimiter}${env.PATH ?? ""}`;
  return env;
}

function copyAuth(host, from, to) {
  for (const rel of AUTH[host]) {
    const src = path.join(from, rel);
    if (!fs.existsSync(src)) continue;
    fs.mkdirSync(path.dirname(path.join(to, rel)), { recursive: true });
    fs.copyFileSync(src, path.join(to, rel));
  }
}

function removeAuth(host, home) {
  for (const rel of AUTH[host]) fs.rmSync(path.join(home, rel), { force: true });
}

const budgetSeconds = (c, branch) => c.timeoutSeconds * (branch ? 2 : 1);

/** A reply goes back into the run's own session: the isolated home holds no other. */
function hostCommand(host, model, cwd, prompt, resume = false) {
  if (host === "opencode") return ["opencode", ["run", ...(resume ? ["--continue"] : []), "--auto", "--format", "json", "-m", model, prompt]];
  const bypass = ["--skip-git-repo-check", "--trust", "--dangerously-bypass-approvals-and-sandbox", "--dangerously-bypass-hook-trust"];
  if (resume) return ["codex", ["exec", "resume", "--last", "--json", "-m", model, ...bypass, prompt]];
  return ["codex", ["exec", "--json", "-m", model, ...bypass, "-C", cwd, prompt]];
}

/** Each resume/<branch>/ of a case: the reply typed once the run holds, any follow-up, and the graders of what follows. */
function loadBranches(dir) {
  const resume = path.join(dir, "resume");
  if (!fs.existsSync(resume)) return [];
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

async function runOnce(c, opts, branch = null) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `eval-${opts.host}-`));
  const home = path.join(dir, "home");
  fs.mkdirSync(home);
  try {
    return await runIn(c, opts, branch, dir);
  } finally {
    // A kept directory is read by hand and shared: the copied login never stays in it.
    if (opts.keep) removeAuth(opts.host, home);
    else fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function runIn(c, opts, branch, dir) {
  const startedAt = new Date();
  const cwd = path.join(dir, "cwd");
  const home = path.join(dir, "home");
  fs.mkdirSync(cwd);
  const env = isolatedEnv(home, cwd);
  if (opts.home) copyAuth(opts.host, opts.home, home);
  const streams = [];
  let error = null;

  if (c.scaffold) {
    const r = spawnSync("bash", [c.scaffold], { cwd, env, encoding: "utf8" });
    if (r.status !== 0) error = `scaffold failed: ${(r.stderr || r.stdout).trim().slice(-300)}`;
  }
  if (!error) {
    const names = c.plugins.map((p) => path.basename(p)).join(",");
    const setup = ["setup", "--ide", opts.host, "--source", "local", "--path", ROOT, "--plugins", names, "--yes"];
    if (opts.host === "codex") setup.push("--global");
    const r = spawnSync("node", [CLI, ...setup], { cwd, env, encoding: "utf8" });
    if (r.status !== 0) error = `setup failed: ${(r.stderr || r.stdout).trim().slice(-300)}`;
  }
  const t0 = Date.now();
  const deadline = t0 + budgetSeconds(c, branch) * MS;
  const turn = async (prompt, resume) => {
    const out = path.join(dir, `turn-${streams.length + 1}.jsonl`);
    streams.push(out);
    const [cmd, args] = hostCommand(opts.host, opts.model, cwd, prompt, resume);
    const r = await exec(cmd, args, { cwd, env, timeoutMs: Math.max(deadline - Date.now(), MS), outFile: out });
    const raw = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
    if (r.spawnError) return r.spawnError === "ENOENT" ? `${cmd} not found on PATH` : `${cmd} failed to start: ${r.spawnError}`;
    if (r.timedOut) return `timeout after ${budgetSeconds(c, branch)}s${prefixed(hostLogCause(home))}`;
    if (r.code !== 0) return `${cmd} exited ${r.code}${prefixed(failureCause(raw))}`;
    return missingRollout(opts.host, home);
  };
  const traceOf = (from = 0) =>
    NORMALIZE[opts.host](streams.slice(from).map((f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "")).join(""), opts.host === "codex" ? mainRollout(home) : "");
  if (!error) error = await turn(c.prompt, false);
  const held = traceOf();
  const graders = gradeAll(c.graders, held, cwd, branch && "held");
  if (branch) {
    if (!error) error = await answerHolds(branch, { turn: (reply) => turn(reply, true), over: () => runEnded(cwd) });
    graders.push(...gradeAll(branch.graders, afterReply(held, traceOf(), traceOf(1)), cwd, branch.name));
  }
  return {
    ...scoreRun(graders, error),
    turns: traceOf().calls.length,
    durationSeconds: Math.round((Date.now() - t0) / MS),
    startedAt: startedAt.toISOString(),
    error,
    tracePath: opts.keep ? dir : null,
    graders,
    digest: digest(traceOf(), cwd, graders),
  };
}

/** Runs the task functions, at most `jobs` at once; results keep the tasks' order. */
async function pool(tasks, jobs) {
  const results = new Array(tasks.length);
  let next = 0;
  const worker = async () => {
    while (next < tasks.length) {
      const i = next++;
      results[i] = await tasks[i]();
    }
  };
  await Promise.all(Array.from({ length: Math.min(jobs, tasks.length) }, worker));
  return results;
}

function parseArgs(argv) {
  const o = { jobs: 1, threshold: 1, keep: false, case: "*" };
  const flags = { "--host": "host", "--model": "model", "--case": "case", "--runs": "runs", "--jobs": "jobs", "--json": "json", "--home": "home", "--threshold": "threshold" };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--keep") o.keep = true;
    else if (argv[i] === "--resume") o.resume = true;
    else if (flags[argv[i]]) o[flags[argv[i]]] = argv[++i];
    else throw new Error(`unknown option ${argv[i]}`);
  }
  for (const k of ["runs", "jobs", "threshold"]) if (o[k] !== undefined) o[k] = Number(o[k]);
  if (!AUTH[o.host]) throw new Error("--host opencode|codex is required");
  if (!o.model) throw new Error("--model is required");
  o.home ??= process.env.EVAL_AUTH_HOME;
  return o;
}

/** `claude plugin eval --case`: a star spans folders, so `sdlc/*` picks a flow and `*` every case. */
function caseMatcher(glob) {
  return new RegExp(`^${glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`);
}

/** Every folder under the evals dir holding a case.yaml, at any depth; results/ is output, not cases. */
function findCases(evals) {
  return fs
    .readdirSync(evals, { recursive: true })
    .filter((f) => path.basename(f) === "case.yaml" && !f.startsWith(`results${path.sep}`))
    .map((f) => path.join(evals, path.dirname(f)))
    .sort();
}

/** Each case the filter matches with the branches to run it with; a filter that selects nothing must not pass as a green run. */
function selectCases(evals, opts) {
  const nameRe = caseMatcher(opts.case);
  const cases = findCases(evals).map(loadCase).filter((c) => nameRe.test(c.name));
  if (!cases.length) throw new Error(`no case matches ${opts.case}`);
  // --resume answers each held run with its case's resume branches; without it a run is one turn.
  const selected = cases.map((c) => ({ c, branches: opts.resume ? loadBranches(c.dir) : [null] })).filter(({ branches }) => branches.length);
  if (!selected.length) throw new Error(`no case with resume branches matches ${opts.case}`);
  return selected;
}

async function main(argv) {
  const opts = parseArgs(argv);
  const selected = selectCases(path.join(ROOT, "evals"), opts);
  if (!fs.existsSync(CLI)) {
    const r = spawnSync("pnpm", ["-C", path.join(ROOT, "cli"), "build"], { stdio: "inherit" });
    if (r.status !== 0) throw new Error("cli build failed");
  }
  const started = Date.now();
  const startedAt = new Date().toISOString();
  const report = [];
  for (const { c, branches } of selected) {
    const n = opts.runs ?? c.runs ?? DEFAULT_RUNS;
    const runs = await pool(branches.flatMap((b) => Array.from({ length: n }, () => () => runOnce(c, opts, b))), opts.jobs);
    const score = runs.reduce((s, r) => s + r.score, 0) / runs.length;
    const passRate = runs.filter((r) => r.passed).length / runs.length;
    report.push({
      name: c.name,
      dir: path.relative(ROOT, c.dir),
      runsPerCase: n,
      timeoutSeconds: c.timeoutSeconds,
      graders: c.graders,
      arms: { with: runs },
      aggregates: { score, passRate },
    });
    const failed = runs.flatMap((r) => r.graders.filter((g) => g.scored && !g.passed).map((g) => g.name));
    console.log(`${c.name}: score ${score.toFixed(2)} pass ${runs.filter((r) => r.passed).length}/${runs.length}${failed.length ? ` failed: ${[...new Set(failed)].join(", ")}` : ""}`);
    for (const e of new Set(runs.map((r) => r.error).filter(Boolean))) console.log(`  error: ${e}`);
    for (const r of runs.filter((x) => !x.passed)) console.log(`  FAIL ${digestLine(r.digest)}`);
  }
  const scores = report.map((c) => c.aggregates.score);
  const result = {
    schemaVersion: 1,
    host: opts.host,
    model: opts.model,
    startedAt,
    durationSeconds: Math.round((Date.now() - started) / MS),
    suite: { caseFilter: opts.case, threshold: opts.threshold },
    cases: report,
    aggregates: {
      casesTotal: report.length,
      casesPassed: scores.filter((s) => s >= opts.threshold).length,
      overallScore: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0,
    },
  };
  if (opts.json) fs.writeFileSync(opts.json, `${JSON.stringify(result, null, 2)}\n`);
  return scores.every((s) => s >= opts.threshold) ? 0 : 1;
}

if (require.main === module) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e) => {
      console.error(e.message);
      process.exit(2);
    },
  );
}

module.exports = {
  caseMatcher,
  findCases,
  MAX_HOLDS,
  runEnded,
  afterReply,
  answerHolds,
  budgetSeconds,
  copyAuth,
  digest,
  digestLine,
  exec,
  failureCause,
  globToRegExp,
  grade,
  gradeAll,
  hostCommand,
  hostLogCause,
  isolatedEnv,
  lines,
  loadBranches,
  loadCase,
  loadGraders,
  mainRollout,
  missingRollout,
  normalizeCodex,
  normalizeOpencode,
  parseArgs,
  pool,
  removeAuth,
  rolloutCalls,
  runOnce,
  scoreRun,
  selectCases,
};
