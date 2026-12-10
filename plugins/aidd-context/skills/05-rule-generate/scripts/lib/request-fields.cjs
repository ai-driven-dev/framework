"use strict";
// Source: scripts/writer-kit/request-fields.cjs. Each skills/*/scripts/lib/request-fields.cjs is a copy: edit the source, then run node scripts/check/run.cjs --fix.
// The checks every writer runs on the request it is given.
const { refuse } = require("./cli.cjs");

// The request fields every writer reads itself; any other field maps to a host field or is refused.
const BODY = "body";
const NATIVE_OPTIONS = "nativeOptions";
const IDENTITY_FIELDS = ["name", "description", BODY, NATIVE_OPTIONS];

const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LINE_BREAK = /[\r\n]/;

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isKebabCase = (value) => typeof value === "string" && KEBAB_CASE.test(value);
const isFilled = (value) => typeof value === "string" && value.trim() !== "";
const isSingleLine = (value) => typeof value === "string" && !LINE_BREAK.test(value);
const isFilledLine = (value) => isFilled(value) && isSingleLine(value);

/** The known tools the `list` array names, in the writer's own order; `hint` follows the refusal of an unknown one. */
function selectTools(list, known, hint = "") {
  if (!Array.isArray(list) || list.some((tool) => !known.includes(tool))) refuse(`Unknown tool; expected ${known.join(",")}.${hint}`);
  return known.filter((tool) => list.includes(tool));
}

/** Refuses a request without a one-line description and a body. */
function validateDescriptionAndBody(request) {
  if (!isFilledLine(request.description)) refuse("Description must be a non-empty single line.");
  if (!isFilled(request.body)) refuse("Body must be non-empty.");
}

/** Refuses a request that is not an object with a kebab-case name, a one-line description and a body. */
function validateIdentity(request) {
  if (!isObject(request)) refuse("Input must be a JSON object.");
  if (!isKebabCase(request.name)) refuse("Name must be kebab-case.");
  validateDescriptionAndBody(request);
}

/** Refuses a top-level field `accepts(key, value)` cannot map; a field only one host knows belongs in nativeOptions. */
function refuseUnmappedFields(request, accepts) {
  for (const [key, value] of Object.entries(request)) {
    if (key !== NATIVE_OPTIONS && !accepts(key, value)) refuse(`Field ${key} has an unsupported value; put any other host field in nativeOptions.<host>.`);
  }
}

module.exports = { BODY, NATIVE_OPTIONS, IDENTITY_FIELDS, isObject, isKebabCase, isFilled, isSingleLine, isFilledLine, selectTools, validateDescriptionAndBody, validateIdentity, refuseUnmappedFields };
