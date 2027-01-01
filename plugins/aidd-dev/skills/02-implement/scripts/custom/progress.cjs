"use strict";
// The plan status and its phases tell one possible story; a blocked plan may stop anywhere.
const { readState } = require("./state.cjs");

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
  return found;
};
