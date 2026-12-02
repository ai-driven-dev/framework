import {
  parseFrontmatter,
  reshapeFrontmatter,
  rulePatterns,
} from "../../../../shared/domain/markdown.js";
import type { RuleMarkdown } from "../../../../shared/domain/materialization/build-contract.js";
import {
  type FlatArtifactLayout,
  statesRuleScope,
} from "../../../../shared/domain/materialization/flat-paths.js";
import type { ComponentPlan } from "./component-pipeline.js";

/** Limit: `paths` is a list in every shipped rule; a bare string is read as no scope. */
export function ruleScope(content: string): readonly unknown[] {
  return rulePatterns(parseFrontmatter(content).frontmatter);
}

/** Limit: the install route also rewrites a path a rule mentions to the tool's link syntax and the build does not; no shipped rule carries one. */
export function ruleFilePlan(
  plan: ComponentPlan,
  content: string,
  { layout, markdown }: { layout: Pick<FlatArtifactLayout, "rules">; markdown?: RuleMarkdown }
): ComponentPlan {
  if (markdown !== undefined && !statesRuleScope(layout)) {
    return { ...plan, shape: (text) => reshapeFrontmatter(text, markdown) };
  }
  return statesRuleScope(layout) ? scopeStated(plan, ruleScope(content)) : plan;
}

function scopeStated(plan: ComponentPlan, paths: readonly unknown[]): ComponentPlan {
  const line =
    paths.length === 0
      ? ""
      : `Applies to files matching ${paths.map((glob) => `\`${glob}\``).join(", ")}.\n\n`;
  return {
    ...plan,
    shape: (text) =>
      reshapeFrontmatter(text, {
        frontmatter: () => ({}),
        serialize: (_, body) => line + body,
      }),
  };
}
