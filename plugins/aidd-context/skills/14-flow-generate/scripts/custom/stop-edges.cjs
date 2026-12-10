// @ts-check
"use strict";
// A reader tells a route that stops the run by its dotted line: a route into a stop end is dotted, every other route solid.
const { PHASE, PHASE_KINDS, readGraph, readRoot, stopsAt, stopOutcomes } = require("./flow-graph.cjs");

/**
 * @typedef {import("./flow-graph.cjs").Graph} Graph
 * @typedef {{ file?: string, line: number, case: string, values: Record<string, string> }} Finding
 * @typedef {{ text: string, files: string[], view: (file: string) => { text: string } }} Context
 */

const ignore = () => {};

/** The routes of `graph` drawn solid into a stop or dotted elsewhere. @param {Graph} graph @param {Set<string>} stops @param {string} [file] @returns {Finding[]} */
function findings(graph, stops, file) {
  return graph.edges
    .filter(({ to, dotted }) => stops.has(to) !== dotted)
    .map(({ to, dotted, line }) => ({ file, line, case: dotted ? "dotted-route" : "solid-stop", values: { to } }));
}

/** @param {Context} ctx @returns {Finding[]} */
module.exports = (ctx) => {
  const graph = readGraph(ctx.text, { phase: PHASE }, ignore);
  if (!graph) return [];
  const root = readRoot(ctx.text);
  const rootStops = new Set([...root.ends].filter((end) => stopsAt(root, end)));
  const phases = [...root.files].filter(([, file]) => ctx.files.includes(file));
  return [
    ...findings(graph, rootStops),
    ...phases.flatMap(([phase, file]) => {
      const drawn = readGraph(ctx.view(file).text, PHASE_KINDS, ignore);
      return drawn ? findings(drawn, new Set(stopOutcomes(root, phase)), file) : [];
    }),
  ];
};
