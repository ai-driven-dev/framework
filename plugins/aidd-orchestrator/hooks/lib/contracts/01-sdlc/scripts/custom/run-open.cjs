"use strict";
// A flow's run record is open while it is at a phase, not at an end and not held at a wait.
module.exports = ({ text, lines }) => {
  let run;
  try {
    run = JSON.parse(text);
  } catch {
    return [];
  }
  if (typeof run?.at !== "string" || run.ended === true || run.waiting) return [];
  return [{ case: "open", line: lines.findIndex((line) => line.includes('"at"')) + 1 || 1, values: { phase: run.at } }];
};
