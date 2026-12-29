"use strict";
// The plan status and its phases tell one possible story; a blocked plan may stop anywhere.
const { readState, listNumbers } = require("./state.cjs");

const describe = (phase) => phase.status ?? "missing";

module.exports = (ctx) => {
  const { planStatus, phases } = readState(ctx.root);
  const say = (name, values) => ({ line: 1, case: name, values });
  if (planStatus === "blocked") return [];
  const found = [];
  if (planStatus === "pending") {
    for (const phase of phases.filter((p) => p.status && p.status !== "pending")) found.push(say("pending-but-started", { number: phase.number, status: phase.status }));
  }
  if (planStatus === "implemented") {
    for (const phase of phases.filter((p) => p.status !== "done")) found.push(say("implemented-but-unfinished", { number: phase.number, state: describe(phase) }));
  }
  const running = phases.filter((phase) => phase.status === "in-progress");
  if (running.length > 1) found.push(say("parallel-phases", { numbers: listNumbers(running) }));
  const byNumber = new Map(phases.map((phase) => [phase.number, phase]));
  for (const phase of phases.filter((p) => p.status === "in-progress" || p.status === "done")) {
    for (const need of phase.dependencies.map((number) => byNumber.get(number)).filter((dep) => dep && dep.status !== "done")) {
      found.push(say("unmet-dependency", { number: phase.number, status: phase.status, need: need.number, state: describe(need) }));
    }
  }
  return found;
};
