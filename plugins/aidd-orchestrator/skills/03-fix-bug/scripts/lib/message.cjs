// @ts-check
"use strict";
// How a contract words a finding: the engine and any runtime that reports a contract case read the same sentence.

/**
 * @typedef {{ op: string, check?: string, fix: string | Record<string, string> }} Rule
 * @typedef {{ case?: string, fix?: string, values?: Record<string, string> }} Hit
 */

class ContractError extends Error {}

/** @param {string} template @param {Record<string, string>} values */
const fill = (template, values) => template.replace(/\{(\w+)\}/gu, (whole, key) => (key in values ? values[key] : whole));

/**
 * A custom check holds no message: its hit names the contract's own, by `case` when the rule's fix is an object. A built-in op words its own findings.
 * @param {string} id @param {Rule} rule @param {Hit} hit @returns {string}
 */
function messageOf(id, rule, hit) {
  if (rule.op !== "custom") return hit.fix ?? /** @type {string} */ (rule.fix);
  const where = `${id}: check ${rule.check}`;
  if ("fix" in hit) throw new ContractError(`${where} returned its own fix, the message belongs in the contract`);
  if (typeof rule.fix === "string") {
    if (hit.case !== undefined) throw new ContractError(`${where} returned case ${hit.case}, but fix is one message`);
    return rule.fix;
  }
  if (hit.case === undefined) throw new ContractError(`${where} returned a finding without case, case is required for a fix object`);
  if (!Object.hasOwn(rule.fix, hit.case)) throw new ContractError(`${id}: unknown case ${hit.case} returned by check ${rule.check}`);
  return rule.fix[hit.case];
}

/** The finding as the contract words it, its values filled in. @param {string} id @param {Rule} rule @param {Hit} hit */
const sentenceOf = (id, rule, hit) => fill(messageOf(id, rule, hit), hit.values ?? {});

module.exports = { ContractError, fill, messageOf, sentenceOf };
