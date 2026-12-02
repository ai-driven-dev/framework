import type { InstalledRule } from "../../../contexts/installation/contract/installed-rule.js";
import type { Output } from "../../terminal/output.model.js";

/** The two-space indent and the trailing newline are part of the contract. */
export function printInstalledRulesJson(output: Output, rules: readonly InstalledRule[]): void {
  output.print(JSON.stringify(rules, null, 2));
}

/** On a terminal an empty answer and a command that never ran look identical. */
export function printInstalledRules(output: Output, rules: readonly InstalledRule[]): void {
  if (rules.length === 0) {
    output.info("No rules installed for any AI tool.");
    return;
  }
  for (const rule of rules) {
    const scope = rule.paths === undefined ? "every file" : rule.paths.join(", ");
    output.print(`${rule.tool}  ${rule.path}`);
    output.print(`  ${rule.description === "" ? "(no description)" : rule.description}`);
    output.print(`  applies to: ${scope}`);
  }
}
