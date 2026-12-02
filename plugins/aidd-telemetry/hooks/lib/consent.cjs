const fs = require("node:fs");
const path = require("node:path");
const { git } = require("./git.cjs");
const { appendRecord } = require("./jsonl.cjs");
const { telemetryDir } = require("./telemetry-dir.cjs");

/** A key that grants names an interval: `2:` (this version of measurement) and its token. */
const GRANTING = /^2:(\S+)$/u;

/** Null when the key grants nothing: a bare `2`, `off`, another number or nothing. */
function tokenOfKey(value) {
  if (typeof value !== "string") return null;
  const match = GRANTING.exec(value);
  return match === null ? null : match[1];
}

/** The environment refuses on exactly "0". */
function refusedByEnvironment(env = process.env) {
  return env.AIDD_TELEMETRY === "0";
}

/** `--local` is the repository's own config: shared by every linked worktree, carried by no commit. */
function readConsent(cwd, env = process.env) {
  const run = git(cwd, ["config", "--local", "--get", "aidd.telemetry"], env);
  return run.status === 0 ? run.stdout.replace(/\r?\n$/u, "") : null;
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sameKeys(object, keys) {
  const held = Object.keys(object);
  return held.length === keys.length && keys.every((key) => held.includes(key));
}

function instant(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? Date.parse(value) : null;
}

function nonEmpty(value) {
  return typeof value === "string" && value !== "";
}

/** The clone of an `open` line, as the CLI writes it, or null when it is not exactly that. */
function parseClone(value) {
  if (!isObject(value)) return null;
  const { path: clonePath, dev, ino, birthtimeMs } = value;
  if (!nonEmpty(clonePath) || !nonEmpty(dev) || !nonEmpty(ino) || ino === "0") return null;
  if (!Number.isInteger(birthtimeMs) || birthtimeMs < 0) return null;
  return { path: clonePath, identity: { dev, ino, birthtimeMs } };
}

/** Normalised exactly as the CLI's `clone-identity.ts`: inode and device as text so a Windows file index is not rounded, a missing birth time as `0`. */
function identityFromStat(stat) {
  if (stat.ino === 0n) return null;
  const born = stat.birthtimeMs <= 0n ? 0n : stat.birthtimeMs;
  return { dev: String(stat.dev), ino: String(stat.ino), birthtimeMs: Number(born) };
}

function sameIdentity(a, b) {
  return a.dev === b.dev && a.ino === b.ino && a.birthtimeMs === b.birthtimeMs;
}

/** `{token, clone, open}` or `{token, close}` exactly; anything else is null. */
function parseLine(line) {
  let value;
  try {
    value = JSON.parse(line);
  } catch {
    return null;
  }
  if (!isObject(value) || typeof value.token !== "string" || !/^\S+$/u.test(value.token)) return null;
  if (sameKeys(value, ["token", "clone", "open"])) {
    const clone = parseClone(value.clone);
    const at = instant(value.open);
    return clone === null || at === null
      ? null
      : { kind: "open", token: value.token, path: clone.path, identity: clone.identity, at };
  }
  if (sameKeys(value, ["token", "close"])) {
    const at = instant(value.close);
    return at === null ? null : { kind: "close", token: value.token, at };
  }
  return null;
}

/** Same rules as the CLI: a blank line is not damage, a token opened twice is its first opening, closed twice ends at the earliest close. */
function parseConsentLog(text) {
  const events = [];
  let damaged = false;
  // The text after the last newline is a write cut short or still in flight: ignored whole, even when it would parse.
  const terminated = (text ?? "").split("\n");
  terminated.pop();
  for (const line of terminated) {
    if (line.trim() === "") continue;
    const event = parseLine(line);
    if (event === null) damaged = true;
    else events.push(event);
  }
  const closes = new Map();
  for (const event of events) {
    if (event.kind === "close") closes.set(event.token, Math.min(event.at, closes.get(event.token) ?? event.at));
  }
  const intervals = new Map();
  for (const event of events) {
    if (event.kind !== "open" || intervals.has(event.token)) continue;
    intervals.set(event.token, {
      token: event.token,
      path: event.path,
      identity: event.identity,
      from: event.at,
      to: closes.has(event.token) ? closes.get(event.token) : null,
    });
  }
  return { damaged, intervals: [...intervals.values()] };
}

/** A clone consents only when its key names an interval opened for this very clone, path and identity both: a key set by hand, carried by a copy, or left in a moved clone names none. */
function decideConsent({ key, log, realpath, identity }) {
  if (log.damaged) return { granted: false, close: [] };
  const token = tokenOfKey(key);
  const here = log.intervals.filter(
    (interval) =>
      interval.to === null &&
      interval.path === realpath &&
      identity !== null &&
      identity !== undefined &&
      sameIdentity(interval.identity, identity)
  );
  return {
    granted: here.some((interval) => interval.token === token),
    close: here.filter((interval) => interval.token !== token).map((interval) => interval.token),
  };
}

function consentLogFile(env) {
  return path.join(telemetryDir({ env }), "ledger", "consents.jsonl");
}

function readConsentLog(file) {
  try {
    return parseConsentLog(fs.readFileSync(file, "utf8"));
  } catch {
    return parseConsentLog("");
  }
}

/** The real path of the clone's git common dir, spelled as the CLI records it. */
function commonDirRealpath(cwd, env) {
  const run = git(cwd, ["rev-parse", "--git-common-dir"], env);
  if (run.status !== 0) return null;
  try {
    return fs.realpathSync.native(path.resolve(fs.realpathSync.native(cwd), run.stdout.trim()));
  } catch {
    return null;
  }
}

/** The identity of the directory at `realpath`, null when it cannot be looked at or has none. */
function identityOf(realpath) {
  try {
    return identityFromStat(fs.statSync(realpath, { bigint: true }));
  } catch {
    return null;
  }
}

/** The environment is asked first, then the log, so a refusal and a machine where nobody opted in spawn nothing; a committed file cannot opt a teammate in. */
function consentGranted(cwd, env = process.env, now = new Date()) {
  if (refusedByEnvironment(env)) return false;
  const file = consentLogFile(env);
  const log = readConsentLog(file);
  if (log.damaged || !log.intervals.some((interval) => interval.to === null)) return false;
  const realpath = commonDirRealpath(cwd, env);
  if (realpath === null) return false;
  const decision = decideConsent({
    key: readConsent(cwd, env),
    log,
    realpath,
    identity: identityOf(realpath),
  });
  for (const token of decision.close) appendRecord(file, { token, close: now.toISOString() }, { dropTornTail: true });
  return decision.granted;
}

module.exports = {
  consentGranted,
  decideConsent,
  identityFromStat,
  parseConsentLog,
  tokenOfKey,
};
