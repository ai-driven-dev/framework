"use strict";
// The checks every writer runs on the request it is given.
const { refuse } = require("./cli.cjs");

const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LINE_BREAK = /[\r\n]/;

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isKebabCase = (value) => typeof value === "string" && KEBAB_CASE.test(value);
const isFilled = (value) => typeof value === "string" && value.trim() !== "";
const isSingleLine = (value) => typeof value === "string" && !LINE_BREAK.test(value);

/** The known tools `list` names, in the writer's own order; `hint` follows the refusal of an unknown one. */
function selectTools(list, known, hint = "") {
  const tools = list.split(",");
  if (tools.some((tool) => !known.includes(tool))) refuse(`Unknown tool; expected ${known.join(",")}.${hint}`);
  return known.filter((tool) => tools.includes(tool));
}

/** Refuses a top-level field whose value the writer cannot map; a field only one host knows belongs in nativeOptions. */
const refuseUnmappedField = (key) => refuse(`Field ${key} has an unsupported value; put any other host field in nativeOptions.<host>.`);

module.exports = { LINE_BREAK, isObject, isKebabCase, isFilled, isSingleLine, selectTools, refuseUnmappedField };
