import { rulePatterns } from "../../../../shared/domain/markdown.js";

function describedRule(fm: Record<string, unknown>): Record<string, unknown> {
  return fm.description === undefined ? {} : { description: fm.description };
}

/** A rule applied by the tool itself keeps nothing; an on-request rule keeps its description. */
export function descriptionOnlyRule(fm: Record<string, unknown>): Record<string, unknown> {
  return fm.alwaysApply === false && fm.description !== undefined
    ? { description: fm.description }
    : {};
}

/** A rule scoped by `paths`, globs renamed to it, an empty list unscoped. */
export function pathsScopedRule(fm: Record<string, unknown>): Record<string, unknown> {
  if ("paths" in fm) {
    const paths = fm.paths;
    if (Array.isArray(paths) && paths.length === 0) return {};
    return { paths };
  }
  if ("globs" in fm) return { paths: fm.globs };
  return descriptionOnlyRule(fm);
}

export function globsScopedRule(fm: Record<string, unknown>): Record<string, unknown> {
  const patterns = rulePatterns(fm);
  const described = describedRule(fm);
  if (patterns.length > 0) {
    return {
      ...described,
      globs: JSON.stringify(patterns).replace(/,/g, ", "),
      alwaysApply: false,
    };
  }
  return fm.alwaysApply === false && fm.description !== undefined
    ? { ...described, alwaysApply: false }
    : {};
}

/** A markdown rule file installed where `install` puts it, renamed to the `.mdc` extension. */
export function asMdc(install: (fileName: string) => string): (fileName: string) => string {
  return (fileName) => {
    const path = install(fileName);
    return path.endsWith(".md") ? `${path.slice(0, -3)}.mdc` : path;
  };
}

/** Limit: `alwaysApply` is not read, so a rule that opts out of it is always included. */
export function inclusionModesRule(fm: Record<string, unknown>): Record<string, unknown> {
  const paths = rulePatterns(fm);
  return paths.length === 0
    ? { inclusion: "always" }
    : { inclusion: "fileMatch", fileMatchPattern: paths };
}

/** Limit: `alwaysApply` is not read, so a rule that opts out of it is always on. */
/** Limit: only the always-on trigger was seen reaching the model; a glob with a comma splits. */
export function activationTriggersRule(fm: Record<string, unknown>): Record<string, unknown> {
  const paths = rulePatterns(fm);
  const described = describedRule(fm);
  return paths.length === 0
    ? { ...described, trigger: "always_on" }
    : { ...described, trigger: "glob", globs: paths.join(", ") };
}
