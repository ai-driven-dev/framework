// @ts-check
"use strict";
// Matches the calls a phase draws against the calls a hook recorded, and finds the declared reports the task folder lacks.
const fs = require("node:fs");
const path = require("node:path");
const { callOf, reportOf } = require("./custom/flow-graph.cjs");

/**
 * @typedef {import("./flow-run.cjs").Call} Call
 * @typedef {import("./flow-run.cjs").Ledger} Ledger
 * @typedef {{ text: string, proof: boolean, report?: string }} Lack A refused call node: whether it lacks its proof, and the declared report missing from the task folder.
 * @typedef {{ missing: Lack[], unproven: string[] }} Audit
 */

/** A skill id as its plugin, when named, and its folder. @param {string} id */
function skillParts(id) {
  const colon = id.indexOf(":");
  return colon < 0 ? { name: id } : { plugin: id.slice(0, colon), name: id.slice(colon + 1) };
}

// A framework plugin's agent a host names `<plugin>-<name>`, such as `aidd-orchestrator-reviewer`.
const PLUGIN_AGENT = /^aidd-[a-z0-9]+-/u;

/**
 * Whether a recorded call proves a call node's call. A host may drop the plugin (`05-review`, `reviewer`), join it with
 * a dash (`aidd-dev-05-review`, `aidd-orchestrator-reviewer`) or keep it for a skill (`aidd-dev:05-review`): the name
 * decides, and the plugin when both name one. An agent is proved by its own name only, so `code-reviewer` never proves `reviewer`.
 * @param {Call} wanted @param {Call} recorded
 */
function proves(wanted, recorded) {
  if (wanted.kind !== recorded.kind || recorded.fallback) return false;
  if (wanted.kind === "agent") return recorded.id.replace(PLUGIN_AGENT, "") === wanted.id;
  const want = skillParts(wanted.id);
  const got = skillParts(recorded.id);
  if (got.plugin !== undefined) return got.name === want.name && (want.plugin === undefined || want.plugin === got.plugin);
  if (got.name === want.name) return true;
  return want.plugin === undefined ? got.name.endsWith(`-${want.name}`) : got.name === `${want.plugin}-${want.name}`;
}

/** Takes the proof of `wanted` out of `left`: a named proof first, then a default subagent for an agent call. @param {Call} wanted @param {Call[]} left */
function takeProof(wanted, left) {
  const named = left.findIndex((proof) => proves(wanted, proof));
  const taken = named >= 0 ? named : left.findIndex((proof) => wanted.kind === "agent" && proof.kind === "agent" && proof.fallback === true);
  return taken >= 0 && left.splice(taken, 1).length > 0;
}

/**
 * Whether the host could have missed a skill call: one a subagent loaded, on a host whose hook never sees a subagent's calls.
 * @param {Call} wanted @param {Ledger} ledger
 */
const hiddenInSubagent = (wanted, ledger) => wanted.kind === "skill" && ledger.seen?.subagents === false && ledger.calls.some((proof) => proof.kind === "agent");

/**
 * Each required call node takes one proof of its own, and its declared report must be in the task folder on every host.
 * A call the host could not show is unproven, never missing.
 * @param {string[]} required call node texts
 * @param {Ledger | undefined} ledger the proofs of the current phase
 * @param {string} task
 * @returns {Audit}
 */
function audit(required, ledger, task) {
  const kinds = new Set(ledger?.seen?.kinds ?? []);
  const left = [...(ledger?.calls ?? [])];
  /** @type {Audit} */
  const found = { missing: [], unproven: [] };
  for (const text of required) {
    const wanted = callOf(text);
    if (!wanted) continue;
    const declared = reportOf(text);
    const report = declared !== undefined && !fs.existsSync(path.join(task, declared)) ? declared : undefined;
    const shown = ledger !== undefined && kinds.has(wanted.kind);
    const proved = shown && takeProof(wanted, left);
    const proof = shown && !proved && !hiddenInSubagent(wanted, ledger);
    if (!proved && !proof) found.unproven.push(text);
    if (proof || report) found.missing.push({ text, proof, report });
  }
  return found;
}

module.exports = { audit };
