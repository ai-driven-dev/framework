// @ts-check
"use strict";
// A call's report must be a file the contract scope of a skill it names holds, or the flow's own contract: the route gate and the
// turn-end check judge only those, so a report named outside them is never judged. Only a contract declaring `flowReports`
// covers a flow's task folder, where its scope's last part must name the report. A skill with no contract, or none found,
// is not checked.
const fs = require("node:fs");
const path = require("node:path");
const { globRegex } = require("../lib/engine.cjs");
const { readGraph, phaseGraphs, reportOf, PHASE, CAPABILITY } = require("./flow-graph.cjs");

const CONTRACT = path.join("scripts", "contract.json");

/** The versions of a cached plugin install, newest name last. @param {string} folder */
const versionsIn = (folder) => (fs.existsSync(folder) ? fs.readdirSync(folder).sort().reverse().map((version) => path.join(folder, version)) : []);

/**
 * The folders a plugin's skill may be installed in, near the flow generator running this check or near the flow:
 * `<plugins>/<plugin>/skills/<skill>`, a cache's `<marketplace>/<plugin>/<version>/skills/<skill>`, or a flat
 * `<skills>/<plugin>-<skill>`.
 */
function skillFolders(contractDir, flow, plugin, skill) {
  const nearby = (skills) => {
    const besidePlugin = path.resolve(skills, "..", "..", plugin);
    const besideVersion = path.resolve(skills, "..", "..", "..", plugin);
    return [besidePlugin, ...versionsIn(besideVersion)].map((root) => path.join(root, "skills", skill)).concat(path.join(skills, `${plugin}-${skill}`));
  };
  return [...nearby(path.resolve(contractDir, "..", "..")), ...nearby(path.dirname(flow))];
}

/**
 * The scope of the contract in a skill folder, undefined when it has none; empty when the contract does not judge flow reports.
 * @param {string} folder
 */
function contractScope(folder) {
  const file = path.join(folder, CONTRACT);
  const contract = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  if (!Array.isArray(contract.scope)) return undefined;
  return contract.flowReports === true ? contract.scope : [];
}

/** The scope of the called skill's contract, or undefined when none is found. */
function scopeOf(contractDir, flow, ref) {
  const [plugin, skill] = ref.split(":");
  const folder = skillFolders(contractDir, flow, plugin, skill).find((candidate) => fs.existsSync(path.join(candidate, CONTRACT)));
  return folder === undefined ? undefined : contractScope(folder);
}

/** Whether a scope holds the report: its last part names it. @param {string[]} scope @param {string} report */
const holds = (scope, report) => scope.some((glob) => globRegex(glob.split("/").pop()).test(report));

module.exports = (ctx) => {
  const hits = [];
  const root = readGraph(ctx.text, { phase: PHASE });
  if (!root) return hits;
  const own = contractScope(ctx.root) ?? [];
  for (const { file, graph } of phaseGraphs(root, ctx)) {
    for (const node of graph.nodes.values()) {
      const report = node.kind === "call" ? reportOf(node.value ?? "") : undefined;
      if (!report) continue;
      // a call may name a skill it never runs: one contract of the skills it names holding the report is enough
      const contracts = [...(node.value ?? "").matchAll(CAPABILITY)].map(([, , ref]) => ({ ref, scope: scopeOf(ctx.contractDir, ctx.root, ref) })).filter(({ scope }) => scope);
      const scope = contracts.flatMap((contract) => contract.scope ?? []);
      if (contracts.length > 0 && !holds([...scope, ...own], report)) hits.push({ file, line: node.line, case: "outside-scope", values: { report, skill: contracts.map(({ ref }) => ref).join(", "), scope: scope.join(", ") } });
    }
  }
  return hits;
};
