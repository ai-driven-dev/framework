"use strict";
// Source: scripts/writer-kit/native-options.cjs. Each skills/*/scripts/lib/native-options.cjs is a copy: edit the source, then run node scripts/check/run.cjs --fix.
// Host fields a request passes through untouched, keyed by host: `nativeOptions: { <host>: { <field>: <value> } }`.
// The writer checks only what would corrupt the file it writes; whether the host reads a field is the host's documentation.
const { refuse } = require("./cli.cjs");
const { isObject } = require("./request-fields.cjs");

// A field name every frontmatter and config format writes unquoted.
const NATIVE_KEY = /^[A-Za-z][A-Za-z0-9_-]*$/u;

/**
 * Whether a parsed JSON value writes back as itself: `1e999` parses to Infinity, which JSON writes as null.
 * A format with no null, such as TOML, also refuses a null at any depth.
 */
function isWritable(value, { allowsNull }) {
  if (value === null) return allowsNull;
  if (typeof value === "number") return Number.isFinite(value);
  return typeof value !== "object" || Object.values(value).every((item) => isWritable(item, { allowsNull }));
}

/**
 * Refuses native options for an unselected host, of the wrong shape, or naming a field the writer writes.
 * `rulesOf(host)` gives `{ reserved, unsupported?, rejectsNull? }`: the fields the writer owns there,
 * why the host takes no native field at all, and whether its format cannot hold a null.
 */
function validateNativeOptions(nativeOptions, selected, rulesOf) {
  if (nativeOptions === undefined) return;
  if (!isObject(nativeOptions)) refuse("nativeOptions must be an object keyed by selected target.");
  for (const [host, options] of Object.entries(nativeOptions)) {
    if (!selected.includes(host)) refuse(`${host}: native options require a selected target.`);
    if (!isObject(options)) refuse(`${host}: native options must be an object.`);
    const rules = rulesOf(host);
    if (rules.unsupported && Object.keys(options).length) refuse(`${host}: ${rules.unsupported}`);
    for (const [field, value] of Object.entries(options)) {
      if (!NATIVE_KEY.test(field)) refuse(`${host}: invalid native field ${JSON.stringify(field)}.`);
      if (rules.reserved.includes(field)) refuse(`${host}: native field ${field} is managed by the writer.`);
      if (!isWritable(value, { allowsNull: !rules.rejectsNull })) refuse(`${host}: native field ${field} has an unsupported value.`);
    }
  }
}

/** The native fields a request gives one host, in request order. */
const nativeFieldsOf = (request, host) => Object.entries(request.nativeOptions?.[host] ?? {});

module.exports = { NATIVE_KEY, isWritable, validateNativeOptions, nativeFieldsOf };
